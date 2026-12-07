<?php

if (!defined('ABSPATH')) {
    exit;
}

//////////////////////////////////////////////////////////
// PART API ROUTES
//////////////////////////////////////////////////////////

add_action('rest_api_init', function () {

    register_rest_route(
        'inventory/v1',
        '/parts',
        [
            [
                'methods'  => WP_REST_Server::READABLE,
                'permission_callback' => '__return_true',
                'callback' => 'inventory_get_parts_by_brand',
            ],
            [
                'methods'  => WP_REST_Server::CREATABLE,
                'permission_callback' => function () {
                    return current_user_can('edit_posts');
                },
                'callback' => 'inventory_create_part',
            ],
        ]
    );

    register_rest_route(
        'inventory/v1',
        '/parts/(?P<id>\d+)',
        [
            [
                'methods'  => WP_REST_Server::EDITABLE,
                'permission_callback' => function () {
                    return current_user_can('edit_posts');
                },
                'callback' => 'inventory_update_part',
            ],
            [
                'methods'  => WP_REST_Server::DELETABLE,
                'permission_callback' => function () {
                    return current_user_can('edit_posts');
                },
                'callback' => 'inventory_delete_part',
            ],
        ]
    );
});


//////////////////////////////////////////////////////////
// CREATE PART
//////////////////////////////////////////////////////////

function inventory_create_part($request)
{
    $params = $request->get_json_params();

    if (!is_array($params)) {
        $params = [];
    }

    // NAME
    $name = isset($params['name'])
        ? sanitize_text_field($params['name'])
        : '';

    if ($name === '') {
        return new WP_Error(
            'missing_name',
            'Part name is required.',
            ['status' => 400]
        );
    }

    // PART NUMBER
    $part_number = isset($params['part_number'])
        ? trim(sanitize_text_field($params['part_number']))
        : '';

    if ($part_number === '') {
        return new WP_Error(
            'missing_part_number',
            'Part Number is required.',
            ['status' => 400]
        );
    }

    // GTIN
    $gtin = isset($params['gtin'])
        ? sanitize_text_field($params['gtin'])
        : '';

    // GOOGLE PRODUCT CATEGORY
    $google_product_category = isset($params['google_product_category'])
        ? sanitize_text_field($params['google_product_category'])
        : '';

    // BRAND
    $brand_id = isset($params['brand_id'])
        ? absint($params['brand_id'])
        : 0;

    if (!$brand_id) {
        return new WP_Error(
            'missing_brand',
            'Brand is required.',
            ['status' => 400]
        );
    }

    // CATEGORY
    $category_id = isset($params['category_id'])
        ? absint($params['category_id'])
        : 0;

    if (!$category_id) {
        return new WP_Error(
            'missing_category',
            'Category is required.',
            ['status' => 400]
        );
    }

    // SERIES
    $series_id = isset($params['series_id']) &&
        $params['series_id'] !== null
        ? absint($params['series_id'])
        : 0;

    // CHECK DUPLICATE PART NUMBER
    $existing_part_numbers = get_terms([
        'taxonomy'   => 'part',
        'hide_empty' => false,
        'meta_query' => [
            [
                'key'     => 'part_number',
                'value'   => $part_number,
                'compare' => '=',
            ],
        ],
    ]);

    if (is_wp_error($existing_part_numbers)) {
        return $existing_part_numbers;
    }

    if (!empty($existing_part_numbers)) {
        return new WP_Error(
            'duplicate_part_number',
            'A part with this Part Number already exists.',
            ['status' => 400]
        );
    }

    // CHECK DUPLICATE NAME FOR SAME BRAND
    $existing_parts = get_terms([
        'taxonomy'   => 'part',
        'hide_empty' => false,
        'name'       => $name,
    ]);

    if (is_wp_error($existing_parts)) {
        return $existing_parts;
    }

    foreach ($existing_parts as $existing_part) {

        $existing_brand_id = (int) get_term_meta(
            $existing_part->term_id,
            'brand_id',
            true
        );

        if ($existing_brand_id === $brand_id) {
            return new WP_Error(
                'duplicate_part',
                'A part with this name already exists for this brand.',
                ['status' => 400]
            );
        }
    }

    // CREATE PART TERM
    $term = wp_insert_term($name, 'part');

    if (is_wp_error($term)) {
        return $term;
    }

    $term_id = (int) $term['term_id'];

    // BRAND
    update_term_meta($term_id, 'brand_id', $brand_id);

    // CATEGORY
    update_term_meta($term_id, 'category_id', $category_id);

    // SERIES
    if ($series_id) {
        update_term_meta($term_id, 'series_id', $series_id);
    } else {
        delete_term_meta($term_id, 'series_id');
    }

    // BASE PRICE
    if (
        array_key_exists('base_price', $params) &&
        $params['base_price'] !== null &&
        $params['base_price'] !== ''
    ) {
        update_term_meta(
            $term_id,
            'base_price',
            (float) $params['base_price']
        );
    } else {
        delete_term_meta($term_id, 'base_price');
    }

    // PART NUMBER
    update_term_meta($term_id, 'part_number', $part_number);

    // GTIN
    update_term_meta($term_id, 'gtin', $gtin);

    // GOOGLE PRODUCT CATEGORY
    update_term_meta(
        $term_id,
        'google_product_category',
        $google_product_category
    );

    // SHORT DESCRIPTION
    $short_description = (
        array_key_exists('short_description', $params) &&
        $params['short_description'] !== null
    )
        ? sanitize_textarea_field($params['short_description'])
        : '';

    update_term_meta(
        $term_id,
        'short_description',
        $short_description
    );

    // LONG DESCRIPTION
    if (
        array_key_exists('long_description', $params) &&
        $params['long_description'] !== null
    ) {
        $long_description = sanitize_textarea_field(
            $params['long_description']
        );
    } elseif (isset($params['description'])) {
        $long_description = sanitize_textarea_field(
            $params['description']
        );
    } else {
        $long_description = '';
    }

    update_term_meta(
        $term_id,
        'long_description',
        $long_description
    );

    // SEO TITLE
    $seo_title = isset($params['seo_title'])
        ? sanitize_text_field($params['seo_title'])
        : '';

    update_term_meta($term_id, 'seo_title', $seo_title);

    // META DESCRIPTION
    $meta_description = isset($params['meta_description'])
        ? sanitize_textarea_field($params['meta_description'])
        : '';

    update_term_meta(
        $term_id,
        'meta_description',
        $meta_description
    );

    // SEARCH TERMS
    $search_terms = isset($params['search_terms'])
        ? sanitize_text_field($params['search_terms'])
        : '';

    update_term_meta(
        $term_id,
        'search_terms',
        $search_terms
    );

    // LEGACY DESCRIPTION
    update_term_meta(
        $term_id,
        'description',
        $long_description
    );

    // MAIN IMAGE
    if (
        isset($params['image_id']) &&
        $params['image_id'] !== ''
    ) {
        $image_id = absint($params['image_id']);

        if ($image_id) {
            update_term_meta($term_id, 'image_id', $image_id);
        } else {
            delete_term_meta($term_id, 'image_id');
        }
    } else {
        delete_term_meta($term_id, 'image_id');
    }

    // ADDITIONAL IMAGES
    $additional_image_ids = (
        isset($params['additional_image_ids']) &&
        is_array($params['additional_image_ids'])
    )
        ? array_values(
            array_filter(
                array_map('absint', $params['additional_image_ids'])
            )
        )
        : [];

    update_term_meta(
        $term_id,
        'additional_image_ids',
        $additional_image_ids
    );

    // RESPONSE
    return rest_ensure_response(
        inventory_format_part($term_id)
    );
}


//////////////////////////////////////////////////////////
// UPDATE PART
//////////////////////////////////////////////////////////

function inventory_update_part($request)
{
    $term_id = absint($request->get_param('id'));

    if (!$term_id) {
        return new WP_Error(
            'invalid_part_id',
            'Invalid part ID.',
            ['status' => 400]
        );
    }

    // VERIFY PART EXISTS
    $term = get_term($term_id, 'part');

    if (!$term || is_wp_error($term)) {
        return new WP_Error(
            'part_not_found',
            'Part not found.',
            ['status' => 404]
        );
    }

    $params = $request->get_json_params();

    if (!is_array($params)) {
        $params = [];
    }

    // NAME
    $name = array_key_exists('name', $params)
        ? sanitize_text_field($params['name'])
        : $term->name;

    if ($name === '') {
        return new WP_Error(
            'missing_name',
            'Part name is required.',
            ['status' => 400]
        );
    }

    // PART NUMBER
    $part_number = array_key_exists('part_number', $params)
        ? trim(sanitize_text_field($params['part_number']))
        : trim(
            sanitize_text_field(
                get_term_meta($term_id, 'part_number', true)
            )
        );

    if ($part_number === '') {
        return new WP_Error(
            'missing_part_number',
            'Part Number is required.',
            ['status' => 400]
        );
    }

    // BRAND
    $brand_id = array_key_exists('brand_id', $params)
        ? absint($params['brand_id'])
        : (int) get_term_meta($term_id, 'brand_id', true);

    if (!$brand_id) {
        return new WP_Error(
            'missing_brand',
            'Brand is required.',
            ['status' => 400]
        );
    }

    // CATEGORY
    $category_id = array_key_exists('category_id', $params)
        ? absint($params['category_id'])
        : (int) get_term_meta($term_id, 'category_id', true);

    if (!$category_id) {
        return new WP_Error(
            'missing_category',
            'Category is required.',
            ['status' => 400]
        );
    }

    // CHECK DUPLICATE PART NUMBER
    $existing_part_numbers = get_terms([
        'taxonomy'   => 'part',
        'hide_empty' => false,
        'meta_query' => [
            [
                'key'     => 'part_number',
                'value'   => $part_number,
                'compare' => '=',
            ],
        ],
    ]);

    if (is_wp_error($existing_part_numbers)) {
        return $existing_part_numbers;
    }

    foreach ($existing_part_numbers as $existing_part) {

        if ((int) $existing_part->term_id === $term_id) {
            continue;
        }

        return new WP_Error(
            'duplicate_part_number',
            'A part with this Part Number already exists.',
            ['status' => 400]
        );
    }

    // CHECK DUPLICATE NAME FOR SAME BRAND
    $existing_parts = get_terms([
        'taxonomy'   => 'part',
        'hide_empty' => false,
        'name'       => $name,
    ]);

    if (is_wp_error($existing_parts)) {
        return $existing_parts;
    }

    foreach ($existing_parts as $existing_part) {

        if ((int) $existing_part->term_id === $term_id) {
            continue;
        }

        $existing_brand_id = (int) get_term_meta(
            $existing_part->term_id,
            'brand_id',
            true
        );

        if ($existing_brand_id === $brand_id) {
            return new WP_Error(
                'duplicate_part',
                'A part with this name already exists for this brand.',
                ['status' => 400]
            );
        }
    }

    // UPDATE NAME
    if ($name !== $term->name) {

        $updated_term = wp_update_term(
            $term_id,
            'part',
            ['name' => $name]
        );

        if (is_wp_error($updated_term)) {
            return $updated_term;
        }
    }

    // BRAND
    update_term_meta($term_id, 'brand_id', $brand_id);

    // CATEGORY
    update_term_meta($term_id, 'category_id', $category_id);

    // SERIES
    if (array_key_exists('series_id', $params)) {

        if ($params['series_id'] === null || $params['series_id'] === '') {
            delete_term_meta($term_id, 'series_id');
        } else {
            $series_id = absint($params['series_id']);

            if ($series_id) {
                update_term_meta($term_id, 'series_id', $series_id);
            } else {
                delete_term_meta($term_id, 'series_id');
            }
        }
    }

    // BASE PRICE
    if (array_key_exists('base_price', $params)) {

        if (
            $params['base_price'] === null ||
            $params['base_price'] === ''
        ) {
            delete_term_meta($term_id, 'base_price');
        } else {
            update_term_meta(
                $term_id,
                'base_price',
                (float) $params['base_price']
            );
        }
    }

    // PART NUMBER
    update_term_meta($term_id, 'part_number', $part_number);

    // GTIN
    if (array_key_exists('gtin', $params)) {

        $gtin = $params['gtin'] !== null
            ? sanitize_text_field($params['gtin'])
            : '';

        update_term_meta($term_id, 'gtin', $gtin);
    }

    // GOOGLE PRODUCT CATEGORY
    if (array_key_exists('google_product_category', $params)) {

        $google_product_category = $params['google_product_category'] !== null
            ? sanitize_text_field($params['google_product_category'])
            : '';

        update_term_meta(
            $term_id,
            'google_product_category',
            $google_product_category
        );
    }

    // SHORT DESCRIPTION
    if (array_key_exists('short_description', $params)) {

        $short_description = $params['short_description'] !== null
            ? sanitize_textarea_field($params['short_description'])
            : '';

        update_term_meta(
            $term_id,
            'short_description',
            $short_description
        );
    }

    // LONG DESCRIPTION
    if (array_key_exists('long_description', $params)) {

        $long_description = $params['long_description'] !== null
            ? sanitize_textarea_field($params['long_description'])
            : '';

        update_term_meta(
            $term_id,
            'long_description',
            $long_description
        );

        update_term_meta(
            $term_id,
            'description',
            $long_description
        );

    } elseif (array_key_exists('description', $params)) {

        $description = $params['description'] !== null
            ? sanitize_textarea_field($params['description'])
            : '';

        update_term_meta(
            $term_id,
            'long_description',
            $description
        );

        update_term_meta(
            $term_id,
            'description',
            $description
        );
    }

    // SEO TITLE
    if (array_key_exists('seo_title', $params)) {

        $seo_title = $params['seo_title'] !== null
            ? sanitize_text_field($params['seo_title'])
            : '';

        update_term_meta($term_id, 'seo_title', $seo_title);
    }

    // META DESCRIPTION
    if (array_key_exists('meta_description', $params)) {

        $meta_description = $params['meta_description'] !== null
            ? sanitize_textarea_field($params['meta_description'])
            : '';

        update_term_meta(
            $term_id,
            'meta_description',
            $meta_description
        );
    }

    // SEARCH TERMS
    if (array_key_exists('search_terms', $params)) {

        $search_terms = $params['search_terms'] !== null
            ? sanitize_text_field($params['search_terms'])
            : '';

        update_term_meta(
            $term_id,
            'search_terms',
            $search_terms
        );
    }

    // MAIN IMAGE
    if (array_key_exists('image_id', $params)) {

        if ($params['image_id'] === null || $params['image_id'] === '') {
            delete_term_meta($term_id, 'image_id');
        } else {
            $image_id = absint($params['image_id']);

            if ($image_id) {
                update_term_meta($term_id, 'image_id', $image_id);
            } else {
                delete_term_meta($term_id, 'image_id');
            }
        }
    }

    // ADDITIONAL IMAGES
    if (array_key_exists('additional_image_ids', $params)) {

        if (
            $params['additional_image_ids'] === null ||
            !is_array($params['additional_image_ids'])
        ) {
            delete_term_meta($term_id, 'additional_image_ids');
        } else {
            $additional_image_ids = array_values(
                array_filter(
                    array_map('absint', $params['additional_image_ids'])
                )
            );

            if (empty($additional_image_ids)) {
                delete_term_meta($term_id, 'additional_image_ids');
            } else {
                update_term_meta(
                    $term_id,
                    'additional_image_ids',
                    $additional_image_ids
                );
            }
        }
    }

    // RESPONSE
    return rest_ensure_response(
        inventory_format_part($term_id)
    );
}


//////////////////////////////////////////////////////////
// DELETE PART
//////////////////////////////////////////////////////////


function inventory_delete_part($request)
{
    $term_id = absint($request->get_param('id'));

    if (!$term_id) {
        return new WP_Error(
            'invalid_part_id',
            'Invalid Part ID.',
            ['status' => 400]
        );
    }

    $term = get_term($term_id, 'part');

    if (!$term || is_wp_error($term)) {
        return new WP_Error(
            'part_not_found',
            'Part not found.',
            ['status' => 404]
        );
    }

    // Include every registered status, including Trash.
    $post_statuses = array_values(array_unique(array_merge(
        get_post_stati([], 'names'),
        ['trash']
    )));

    // Find every Product Listing belonging to this Part.
    $variant_query = new WP_Query([
        'post_type'      => 'product_variant',
        'post_status'    => $post_statuses,
        'posts_per_page' => -1,
        'fields'         => 'ids',
        'no_found_rows'  => true,
        'meta_query'     => [
            [
                'key'     => '_inventory_variant_part_id',
                'value'   => (string) $term_id,
                'compare' => '=',
            ],
        ],
    ]);

    $variant_ids = array_map('absint', $variant_query->posts);

    // Find Serialized Products assigned directly to this Part.
    $part_products = new WP_Query([
        'post_type'      => 'product',
        'post_status'    => $post_statuses,
        'posts_per_page' => -1,
        'fields'         => 'ids',
        'no_found_rows'  => true,
        'tax_query'      => [
            [
                'taxonomy'         => 'part',
                'field'            => 'term_id',
                'terms'            => [$term_id],
                'include_children' => false,
            ],
        ],
    ]);

    $product_ids = array_map('absint', $part_products->posts);

    // Also find Products linked through each Listing.
    foreach ($variant_ids as $variant_id) {
        $linked_products = new WP_Query([
            'post_type'      => 'product',
            'post_status'    => $post_statuses,
            'posts_per_page' => -1,
            'fields'         => 'ids',
            'no_found_rows'  => true,
            'meta_query'     => [
                [
                    'key'     => '_inventory_variant_id',
                    'value'   => (string) $variant_id,
                    'compare' => '=',
                ],
            ],
        ]);

        $product_ids = array_merge(
            $product_ids,
            array_map('absint', $linked_products->posts)
        );
    }

    $product_ids = array_values(array_unique($product_ids));

    $active_products = [];
    $sold_products = [];
    $protected_products = [];
    $relationship_errors = [];

    // Validate relationships and classify every Product.
    foreach ($product_ids as $product_id) {

        $linked_variant_id = absint(
            get_post_meta($product_id, '_inventory_variant_id', true)
        );

        if (
            !$linked_variant_id ||
            !in_array($linked_variant_id, $variant_ids, true)
        ) {
            $relationship_errors[] = [
                'product_id' => $product_id,
                'listing_id' => $linked_variant_id ?: null,
                'reason'     => 'Missing or incorrect Product Listing relationship.',
            ];

            continue;
        }

        $raw_status = get_post_meta(
            $product_id,
            'inventory_status',
            true
        );

        $status = inventory_normalize_status(
            $raw_status ?: 'active'
        );

        if ($status === 'active') {
            $active_products[] = $product_id;
        } elseif ($status === 'sold') {
            $sold_products[] = $product_id;
        } else {
            $protected_products[] = [
                'product_id' => $product_id,
                'status'     => $status,
            ];
        }
    }

    // Stop if any Product relationships are inconsistent.
    if (!empty($relationship_errors)) {
        return new WP_Error(
            'part_has_invalid_product_relationships',
            'This Part cannot be deleted because some Serialized Products have missing or incorrect Product Listing relationships. Review these records first.',
            [
                'status' => 409,
                'relationship_errors' => $relationship_errors,
                'product_variation_ids' => $variant_ids,
            ]
        );
    }

    // Do not delete Products with protected statuses.
    if (!empty($protected_products)) {
        return new WP_Error(
            'part_has_protected_products',
            'This Part cannot be deleted because some associated Serialized Products have protected inventory statuses.',
            [
                'status' => 409,
                'protected_products' => $protected_products,
            ]
        );
    }

    /*
    |--------------------------------------------------------------------------
    | BUILD SOLD PRODUCT HISTORICAL SNAPSHOTS
    |--------------------------------------------------------------------------
    |
    | Build every snapshot in memory first.
    | No inventory records are deleted during this stage.
    |
    */

    $historical_snapshots = [];

    foreach ($sold_products as $product_id) {

        $listing_id = absint(
            get_post_meta($product_id, '_inventory_variant_id', true)
        );

        $listing = get_post($listing_id);

        if (
            !$listing ||
            $listing->post_type !== 'product_variant'
        ) {
            return new WP_Error(
                'historical_listing_missing',
                'A Sold Product has a missing Product Listing. No records were deleted.',
                [
                    'status' => 409,
                    'product_id' => $product_id,
                    'listing_id' => $listing_id,
                ]
            );
        }

        $part_id = absint(
            get_post_meta($listing_id, '_inventory_variant_part_id', true)
        );

        $condition_id = absint(
            get_post_meta($listing_id, '_inventory_variant_condition_id', true)
        );

        $part = $part_id
            ? get_term($part_id, 'part')
            : null;

        if (!$part || is_wp_error($part)) {
            return new WP_Error(
                'historical_part_missing',
                'A Sold Product has a Listing with a missing Part. No records were deleted.',
                [
                    'status' => 409,
                    'product_id' => $product_id,
                    'listing_id' => $listing_id,
                    'part_id' => $part_id,
                ]
            );
        }

        $brand_id = (int) get_term_meta(
            $part_id,
            'brand_id',
            true
        );

        $brand = $brand_id
            ? get_term($brand_id, 'brand')
            : null;

        $condition = $condition_id
            ? get_term($condition_id, 'condition')
            : null;

        // Preserve the complete Listing metadata so its original
        // SKU, pricing, condition references, and other fields survive.
        $listing_meta = get_post_meta($listing_id);

        // Preserve the Part metadata as well.
        $part_meta = get_term_meta($part_id);

        $historical_snapshots[$product_id] = [
            'listing_id' => $listing_id,
            'listing_title' => $listing->post_title,
            'listing_status' => $listing->post_status,
            'listing_meta' => $listing_meta,

            'part_id' => $part_id,
            'part_name' => $part->name,
            'part_number' => get_term_meta(
                $part_id,
                'part_number',
                true
            ),
            'part_meta' => $part_meta,

            'brand_id' => $brand_id ?: null,
            'brand_name' => (
                $brand && !is_wp_error($brand)
            ) ? $brand->name : '',

            'condition_id' => $condition_id ?: null,
            'condition_name' => (
                $condition && !is_wp_error($condition)
            ) ? $condition->name : '',

            'snapshot_date' => current_time('mysql'),
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | SAVE AND VERIFY ALL SOLD PRODUCT SNAPSHOTS
    |--------------------------------------------------------------------------
    |
    | Every snapshot must be successfully saved and verified before
    | any Active Product, Listing, or Part is deleted.
    |
    */

    foreach ($historical_snapshots as $product_id => $snapshot) {

        update_post_meta(
    $product_id,
    '_inventory_historical_listing_details',
    wp_slash($snapshot)
);

        $saved_snapshot = get_post_meta(
            $product_id,
            '_inventory_historical_listing_details',
            true
        );

        if ($saved_snapshot !== $snapshot) {
            return new WP_Error(
                'historical_snapshot_failed',
                'Could not verify the historical snapshot for a Sold Product. No inventory records were deleted.',
                [
                    'status' => 500,
                    'product_id' => $product_id,
                    'listing_id' => $snapshot['listing_id'],
                ]
            );
        }

        // Preserve the original Listing title on the Sold Product itself.
        wp_update_post([
            'ID' => $product_id,
            'post_title' => $snapshot['listing_title'],
        ]);

        $updated_product = get_post($product_id);

        if (
            !$updated_product ||
            $updated_product->post_title !== $snapshot['listing_title']
        ) {
            return new WP_Error(
                'historical_product_title_failed',
                'Could not preserve the historical Listing title on a Sold Product. No inventory records were deleted.',
                [
                    'status' => 500,
                    'product_id' => $product_id,
                    'listing_id' => $snapshot['listing_id'],
                ]
            );
        }
    }

    /*
    |--------------------------------------------------------------------------
    | DELETE ACTIVE SERIALIZED PRODUCTS
    |--------------------------------------------------------------------------
    */

    $deleted_product_ids = [];

    foreach ($active_products as $product_id) {

        $deleted = wp_delete_post($product_id, true);

        if (!$deleted) {
            return new WP_Error(
                'serialized_product_delete_failed',
                'Failed to delete a Serialized Product. The Part and remaining Listings have not been deleted.',
                [
                    'status' => 500,
                    'failed_product_id' => $product_id,
                    'deleted_product_ids' => $deleted_product_ids,
                ]
            );
        }

        $deleted_product_ids[] = $product_id;
    }

    /*
    |--------------------------------------------------------------------------
    | DELETE PRODUCT LISTINGS
    |--------------------------------------------------------------------------
    */

    $deleted_variant_ids = [];

    foreach ($variant_ids as $variant_id) {

        $deleted = wp_delete_post($variant_id, true);

        if (!$deleted) {
            return new WP_Error(
                'product_listing_delete_failed',
                'Failed to delete a Product Listing. The Part has not been deleted.',
                [
                    'status' => 500,
                    'failed_listing_id' => $variant_id,
                    'deleted_product_ids' => $deleted_product_ids,
                    'deleted_listing_ids' => $deleted_variant_ids,
                    'preserved_sold_product_ids' => $sold_products,
                ]
            );
        }

        $deleted_variant_ids[] = $variant_id;
    }

    /*
    |--------------------------------------------------------------------------
    | DELETE PART LAST
    |--------------------------------------------------------------------------
    */

    $deleted = wp_delete_term($term_id, 'part');

    if (is_wp_error($deleted) || !$deleted) {
        return new WP_Error(
            'part_delete_failed',
            'The associated inventory records were deleted, but the Part itself could not be deleted.',
            [
                'status' => 500,
                'deleted_product_ids' => $deleted_product_ids,
                'deleted_listing_ids' => $deleted_variant_ids,
                'preserved_sold_product_ids' => $sold_products,
            ]
        );
    }

    /*
    |--------------------------------------------------------------------------
    | SUCCESS RESPONSE
    |--------------------------------------------------------------------------
    */

    return rest_ensure_response([
        'success' => true,
        'id' => $term_id,

        'deleted_product_ids' => $deleted_product_ids,

        'preserved_sold_product_ids' => $sold_products,

        'deleted_listing_ids' => $deleted_variant_ids,

        'message' => 'Part and associated Listings were deleted. Active Serialized Products were removed, and Sold Serialized Products were preserved with historical Listing details.',
    ]);
}



//////////////////////////////////////////////////////////
// GET PARTS
//////////////////////////////////////////////////////////

function inventory_get_parts_by_brand($request)
{
    $brand_id = absint($request->get_param('brand_id'));

    $parts = get_terms([
        'taxonomy'   => 'part',
        'hide_empty' => false,
    ]);

    if (is_wp_error($parts)) {
        return $parts;
    }

    $result = [];

    foreach ($parts as $part) {

        $part_id = (int) $part->term_id;

        $part_brand_id = (int) get_term_meta(
            $part_id,
            'brand_id',
            true
        );

        if ($brand_id && $part_brand_id !== $brand_id) {
            continue;
        }

        $result[] = inventory_format_part($part_id);
    }

    return rest_ensure_response($result);
}


//////////////////////////////////////////////////////////
// FORMAT PART
//////////////////////////////////////////////////////////

function inventory_format_part($term_id)
{
    $term = get_term($term_id, 'part');

    if (!$term || is_wp_error($term)) {
        return [];
    }

    $brand_id = (int) get_term_meta(
        $term_id,
        'brand_id',
        true
    );

    $category_id = (int) get_term_meta(
        $term_id,
        'category_id',
        true
    );

    $series_id = (int) get_term_meta(
        $term_id,
        'series_id',
        true
    );

    $base_price = get_term_meta(
        $term_id,
        'base_price',
        true
    );

    $base_price = $base_price !== ''
        ? (float) $base_price
        : null;

    $part_number = get_term_meta(
        $term_id,
        'part_number',
        true
    );

    $gtin = get_term_meta(
        $term_id,
        'gtin',
        true
    );

    $google_product_category = get_term_meta(
        $term_id,
        'google_product_category',
        true
    );

    $short_description = get_term_meta(
        $term_id,
        'short_description',
        true
    );

    $long_description = get_term_meta(
        $term_id,
        'long_description',
        true
    );

    $seo_title = get_term_meta(
        $term_id,
        'seo_title',
        true
    );

    $meta_description = get_term_meta(
        $term_id,
        'meta_description',
        true
    );

    $search_terms = get_term_meta(
        $term_id,
        'search_terms',
        true
    );

    $description = get_term_meta(
        $term_id,
        'description',
        true
    );

    $additional_image_ids = get_term_meta(
        $term_id,
        'additional_image_ids',
        true
    );

    $additional_image_ids = is_array($additional_image_ids)
        ? array_values(array_filter(array_map('absint', $additional_image_ids)))
        : [];

    $image_id = absint(
        get_term_meta($term_id, 'image_id', true)
    );

    return [
        'id' => (int) $term->term_id,

        'name' => html_entity_decode(
            $term->name,
            ENT_QUOTES | ENT_HTML5,
            get_bloginfo('charset') ?: 'UTF-8'
        ),

        'slug' => $term->slug,

        'brand_id' => $brand_id,

        'category_id' => $category_id,

        'series_id' => $series_id ?: null,

        'base_price' => $base_price,

        'part_number' => $part_number ?: '',

        'gtin' => $gtin ?: '',

        'google_product_category' => $google_product_category ?: '',

        'description' => $description ?: '',

        'short_description' => $short_description ?: '',

        'long_description' => $long_description ?: '',

        'seo_title' => $seo_title ?: '',

        'meta_description' => $meta_description ?: '',

        'search_terms' => $search_terms ?: '',

        'image_id' => $image_id,

        'image_url' => $image_id
            ? wp_get_attachment_image_url($image_id, 'medium')
            : null,

        'additional_image_urls' => array_values(
            array_filter(
                array_map(
                    function ($additional_image_id) {
                        return wp_get_attachment_image_url(
                            $additional_image_id,
                            'medium'
                        );
                    },
                    $additional_image_ids
                )
            )
        ),

        'additional_image_ids' => $additional_image_ids,
    ];
}