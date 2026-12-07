<?php

if (!defined('ABSPATH')) {
    exit;
}

error_log('PRODUCT-ENDPOINTS FILE LOADED');

//////////////////////////////////////////////////////////
// HELPERS
//////////////////////////////////////////////////////////

/**
 * Check whether a meta value already exists on another Product.
 */
function inventory_meta_exists($meta_key, $meta_value, $exclude_post_id = 0)
{
    if (!$meta_value) {
        return false;
    }

    $args = [
        'post_type'      => 'product',
        'post_status'    => 'any',
        'posts_per_page' => 1,
        'fields'         => 'ids',
        'post__not_in'   => $exclude_post_id ? [(int) $exclude_post_id] : [],
        'meta_query'     => [
            [
                'key'     => $meta_key,
                'value'   => $meta_value,
                'compare' => '=',
            ],
        ],
    ];

    return (new WP_Query($args))->have_posts();
}

/**
 * Validate that a Product Listing exists.
 */
function inventory_validate_product_listing($listing_id)
{
    $listing_id = absint($listing_id);

    if (!$listing_id) {
        return new WP_Error(
            'missing_product_listing',
            'A Product Listing is required.',
            ['status' => 400]
        );
    }

    $listing = get_post($listing_id);

    if (!$listing || $listing->post_type !== 'product_variant') {
        return new WP_Error(
            'invalid_product_listing',
            'The selected Product Listing does not exist.',
            ['status' => 400]
        );
    }

    if (!in_array($listing->post_status, ['publish', 'draft'], true)) {
        return new WP_Error(
            'invalid_product_listing_status',
            'The selected Product Listing is not available.',
            ['status' => 400]
        );
    }

    return $listing;
}

/**
 * Get the authoritative title from a Product Listing.
 */
function inventory_get_product_listing_title($listing_id)
{
    $listing = get_post(absint($listing_id));

    if (
        !$listing ||
        $listing->post_type !== 'product_variant'
    ) {
        return '';
    }

    return trim((string) $listing->post_title);
}

/**
 * Synchronize one serialized Product title from its Product Listing.
 *
 * The title is inherited and is not returned as a Serialized Product field.
 */
function inventory_sync_product_title_from_listing($product_id, $listing_id = 0)
{
    $product_id = absint($product_id);

    if (!$product_id) {
        return false;
    }

    if (!$listing_id) {
        $listing_id = (int) get_post_meta(
            $product_id,
            '_inventory_variant_id',
            true
        );
    }

    $listing_title = inventory_get_product_listing_title($listing_id);

    if ($listing_title === '') {
        return false;
    }

    $product = get_post($product_id);

    if (
        !$product ||
        $product->post_type !== 'product'
    ) {
        return false;
    }

    if ($product->post_title === $listing_title) {
        return true;
    }

    $result = wp_update_post(
        [
            'ID'         => $product_id,
            'post_title' => $listing_title,
        ],
        true
    );

    if (is_wp_error($result)) {
        error_log(
            'Failed to synchronize Product title for Product ID ' .
            $product_id . ': ' . $result->get_error_message()
        );

        return false;
    }

    return true;
}

/**
 * Synchronize every serialized Product belonging to a Product Listing.
 */
function inventory_sync_listing_product_titles($listing_id)
{
    $listing_id = absint($listing_id);

    if (!$listing_id) {
        return;
    }

    $listing = get_post($listing_id);

    if (
        !$listing ||
        $listing->post_type !== 'product_variant'
    ) {
        return;
    }

    $product_query = new WP_Query(
        [
            'post_type'      => 'product',
            'post_status'    => 'any',
            'posts_per_page' => -1,
            'fields'         => 'ids',
            'meta_query'     => [
                [
                    'key'     => '_inventory_variant_id',
                    'value'   => $listing_id,
                    'compare' => '=',
                ],
            ],
        ]
    );

    foreach ($product_query->posts as $product_id) {
        inventory_sync_product_title_from_listing(
            $product_id,
            $listing_id
        );
    }
}

/**
 * Keep serialized Product titles synchronized when a Product Listing
 * is created or its title is updated.
 */
add_action(
    'save_post_product_variant',
    function ($listing_id, $post, $update) {

        if (
            wp_is_post_revision($listing_id) ||
            wp_is_post_autosave($listing_id)
        ) {
            return;
        }

        if (!$post || $post->post_type !== 'product_variant') {
            return;
        }

        inventory_sync_listing_product_titles($listing_id);

    },
    20,
    3
);

/**
 * Assign the Part and Condition belonging to a Product Listing
 * to its Serialized Product.
 *
 * The Product Listing remains the authoritative relationship.
 */
function inventory_apply_product_listing_terms($product_id, $listing_id)
{
    $part_id = (int) get_post_meta(
        $listing_id,
        '_inventory_variant_part_id',
        true
    );

    $condition_id = (int) get_post_meta(
        $listing_id,
        '_inventory_variant_condition_id',
        true
    );

    if ($part_id) {
        wp_set_object_terms(
            $product_id,
            [$part_id],
            'part',
            false
        );

        $brand_id = inventory_get_brand_from_part($part_id);
        $category_id = inventory_get_category_from_part($part_id);

        if ($brand_id) {
            wp_set_object_terms(
                $product_id,
                [$brand_id],
                'brand',
                false
            );
        }

        if ($category_id) {
            wp_set_object_terms(
                $product_id,
                [$category_id],
                'inventory_category',
                false
            );
        }
    }

    if ($condition_id) {
        wp_set_object_terms(
            $product_id,
            [$condition_id],
            'condition',
            false
        );
    }

    return true;
}

//////////////////////////////////////////////////////////
// TRANSFORM
//////////////////////////////////////////////////////////

/**
 * Return only the fields belonging to a Serialized Product.
 */
//////////////////////////////////////////////////////////
// TRANSFORM SERIALIZED PRODUCT
//////////////////////////////////////////////////////////

//////////////////////////////////////////////////////////
// TRANSFORM SERIALIZED PRODUCT
//////////////////////////////////////////////////////////


function inventory_transform_product($post)
{
    $product_id = (int) $post->ID;

    $listing_id = (int) get_post_meta(
        $product_id,
        '_inventory_variant_id',
        true
    );

    // Historical snapshot takes priority after Listing deletion.
    $historical_details = get_post_meta(
        $product_id,
        '_inventory_historical_listing_details',
        true
    );

    if (!is_array($historical_details)) {
        $historical_details = [];
    }

    $listing_title = $historical_details['listing_title'] ?? '';

    // Fall back to the live Listing for normal records.
    if (!$listing_title && $listing_id) {
        $listing_title = inventory_get_product_listing_title($listing_id);
    }

    // Final fallback for older records.
    if (!$listing_title) {
        $listing_title = get_the_title($product_id) ?: '';
    }

    $serial_number = get_post_meta($product_id, 'serial_number', true);
    $work_order = get_post_meta($product_id, 'work_order', true);
    $inventory_status = get_post_meta($product_id, 'inventory_status', true);
    $test_status = get_post_meta($product_id, 'test_status', true);
    $test_date = get_post_meta($product_id, 'test_date', true);
    $sold_date = get_post_meta($product_id, 'sold_date', true);
    $notes = get_post_meta($product_id, 'notes', true);

    $shelf_terms = wp_get_object_terms(
        $product_id,
        'shelf',
        ['fields' => 'all']
    );

    $shelf = [];

    if (!is_wp_error($shelf_terms)) {
        foreach ($shelf_terms as $term) {
            $shelf[] = [
                'id'   => (int) $term->term_id,
                'name' => $term->name,
                'slug' => $term->slug,
            ];
        }
    }

    return [
        'id'                       => $product_id,
        'product_listing_id'       => $listing_id,
        'product_listing_title'    => $listing_title,
        'historical_listing_details' => $historical_details,
        'serial_number'            => $serial_number,
        'work_order'               => $work_order,
        'shelf'                    => $shelf,
        'inventory_status'         => $inventory_status ?: 'active',
        'test_status'              => (bool) $test_status,
        'test_date'                => $test_date ?: null,
        'sold_date'                => $sold_date ?: null,
        'notes'                    => $notes,
    ];
}


//////////////////////////////////////////////////////////
// REST OUTPUT FILTER
//////////////////////////////////////////////////////////

add_filter('rest_prepare_product', function ($response, $post, $request) {

    // Replace the default REST response entirely.
    $response->data = inventory_transform_product($post);

    return $response;

}, 10, 3);

//////////////////////////////////////////////////////////
// VALIDATION
//////////////////////////////////////////////////////////

add_filter('rest_pre_insert_product', function ($prepared_post, $request) {

    // Identify the existing Product when updating.
    $post_id = (int) $request->get_param('id');

    if (!$post_id && isset($prepared_post->ID)) {
        $post_id = (int) $prepared_post->ID;
    }

    $serial_number = trim(
        (string) $request->get_param('serial_number')
    );

    $work_order = trim(
        (string) $request->get_param('work_order')
    );

    /**
     * PRODUCT LISTING VALIDATION
     *
     * A new Serialized Product must have a Product Listing.
     * An existing Product may retain its current listing
     * when the relationship is not being changed.
     */

    $listing_id = $request->get_param('product_listing_id');

    if ($listing_id !== null && $listing_id !== '') {

        $listing = inventory_validate_product_listing($listing_id);

        if (is_wp_error($listing)) {
            return $listing;
        }

    } elseif (!$post_id) {

        return new WP_Error(
            'missing_product_listing',
            'Select a Product Listing before creating a Serialized Product.',
            ['status' => 400]
        );

    }

    /**
     * WORK ORDER UNIQUENESS
     */

    if (
        $work_order &&
        inventory_meta_exists(
            'work_order',
            $work_order,
            $post_id
        )
    ) {
        return new WP_Error(
            'duplicate_work_order',
            'Work order already exists.',
            ['status' => 400]
        );
    }

    /**
     * SERIAL NUMBER UNIQUENESS
     */

    if (
        $serial_number &&
        inventory_meta_exists(
            'serial_number',
            $serial_number,
            $post_id
        )
    ) {
        return new WP_Error(
            'duplicate_serial_number',
            'Serial number already exists.',
            ['status' => 400]
        );
    }

    /**
     * SOLD DATE FORMAT VALIDATION
     *
     * Accept only valid dates in YYYY-MM-DD format.
     * Reject non-string values to prevent PHP type errors.
     */

    $sold_date = $request->get_param('sold_date');

    if ($sold_date !== null && $sold_date !== '') {

        if (!is_string($sold_date)) {
            return new WP_Error(
                'invalid_sold_date',
                'Sold Date must be a valid date in YYYY-MM-DD format.',
                ['status' => 400]
            );
        }

        $date = DateTime::createFromFormat('!Y-m-d', $sold_date);

        if (
            !$date ||
            $date->format('Y-m-d') !== $sold_date
        ) {
            return new WP_Error(
                'invalid_sold_date',
                'Sold Date must be a valid date in YYYY-MM-DD format.',
                ['status' => 400]
            );
        }
    }

    return $prepared_post;

}, 10, 2);

//////////////////////////////////////////////////////////
// AFTER INSERT
//////////////////////////////////////////////////////////

add_action('rest_after_insert_product', function ($post, $request, $creating) {

    $product_id = (int) $post->ID;

    /**
     * PRODUCT LISTING RELATIONSHIP
     *
     * Save the explicitly selected Product Listing.
     */

    $requested_listing_id = $request->get_param(
        'product_listing_id'
    );

    if (
        $requested_listing_id !== null &&
        $requested_listing_id !== ''
    ) {
        $listing_id = absint($requested_listing_id);
    } else {
        // Preserve the existing relationship during updates
        // when the request does not supply a new listing ID.
        $listing_id = (int) get_post_meta(
            $product_id,
            '_inventory_variant_id',
            true
        );
    }

    if ($listing_id) {

        $listing = inventory_validate_product_listing(
            $listing_id
        );

        if (is_wp_error($listing)) {
            error_log(
                'Invalid Product Listing relationship for Product ' .
                $product_id
            );

            return;
        }

        update_post_meta(
            $product_id,
            '_inventory_variant_id',
            $listing_id
        );

        inventory_apply_product_listing_terms(
            $product_id,
            $listing_id
        );

        // Keep the internal WordPress title synchronized.
        inventory_sync_product_title_from_listing(
            $product_id,
            $listing_id
        );
    }

    /**
     * SERIALIZED PRODUCT META
     *
     * Only save fields belonging to the individual unit.
     */

    $meta_fields = [
        'serial_number',
        'work_order',
        'notes',
        'test_status',
        'test_date',
        'inventory_status',
    ];

    foreach ($meta_fields as $field) {

        $value = $request->get_param($field);

        if ($value !== null) {
            update_post_meta(
                $product_id,
                $field,
                $value
            );
        }
    }

    /**
     * SHELF
     *
     * Shelf is a taxonomy relationship, not ordinary post meta.
     */

    $shelf_ids = $request->get_param('shelf');

    if ($shelf_ids !== null && is_array($shelf_ids)) {

        $shelf_ids = array_values(
            array_filter(
                array_map('absint', $shelf_ids)
            )
        );

        wp_set_object_terms(
            $product_id,
            $shelf_ids,
            'shelf',
            false
        );
    }

    /**
     * INVENTORY STATUS AND SOLD DATE
     */

    $status = inventory_normalize_status(
        get_post_meta(
            $product_id,
            'inventory_status',
            true
        )
    );

    update_post_meta(
        $product_id,
        'inventory_status',
        $status
    );

    if ($status === 'sold') {

        $requested_sold_date = $request->get_param('sold_date');

        if ($requested_sold_date !== null && $requested_sold_date !== '') {

            update_post_meta(
                $product_id,
                'sold_date',
                sanitize_text_field($requested_sold_date)
            );

        } else {

            $existing_sold_date = get_post_meta(
                $product_id,
                'sold_date',
                true
            );

            // Preserve an existing Sold Date.
            // Otherwise, use today's date.
            if (!$existing_sold_date) {
                update_post_meta(
                    $product_id,
                    'sold_date',
                    current_time('Y-m-d')
                );
            }
        }

    } else {

        // Sold Date only applies while the unit is Sold.
        delete_post_meta(
            $product_id,
            'sold_date'
        );
    }

}, 10, 3);