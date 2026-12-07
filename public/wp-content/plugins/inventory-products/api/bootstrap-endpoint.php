<?php

if (!defined('ABSPATH')) {
    exit;
}

/*
|--------------------------------------------------------------------------
| BOOTSTRAP ENDPOINT FILE
|--------------------------------------------------------------------------
*/

error_log('BOOTSTRAP ENDPOINT FILE LOADED');


/*
|--------------------------------------------------------------------------
| REGISTER ROUTE
|--------------------------------------------------------------------------
*/

add_action('rest_api_init', function () {

    register_rest_route('inventory/v1', '/bootstrap', [
        'methods'             => 'GET',
        'permission_callback' => '__return_true',
        'callback'            => 'inventory_bootstrap',
    ]);

});


/*
|--------------------------------------------------------------------------
| BOOTSTRAP ENDPOINT
|--------------------------------------------------------------------------
*/

function inventory_bootstrap($request)
{
    $start = microtime(true);

    error_log('BOOTSTRAP ENDPOINT CALLED');


    /*
    |--------------------------------------------------------------------------
    | SERIALIZED PRODUCTS
    |--------------------------------------------------------------------------
    |
    | Retrieve all published and draft serialized products.
    |
    */

    $products = [];

    $product_query = new WP_Query([
        'post_type'              => 'product',
        'post_status'            => ['publish', 'draft'],
        'posts_per_page'         => -1,
        'orderby'                => 'ID',
        'order'                  => 'ASC',
        'no_found_rows'          => true,
        'update_post_meta_cache' => true,
        'update_post_term_cache' => true,
    ]);

    error_log(
        'BOOTSTRAP | PRODUCT QUERY: ' .
        round((microtime(true) - $start) * 1000, 2) .
        ' ms'
    );


    foreach ($product_query->posts as $post) {

        $formatted_product = inventory_transform_product($post);

        if ($formatted_product !== null) {
            $products[] = $formatted_product;
        }

    }


    error_log(
        'BOOTSTRAP | PRODUCT TRANSFORM: ' .
        round((microtime(true) - $start) * 1000, 2) .
        ' ms'
    );


    /*
    |--------------------------------------------------------------------------
    | PRODUCT LISTINGS
    |--------------------------------------------------------------------------
    |
    | Retrieve all published and draft Product Variations.
    |
    */

    $product_listings = [];

    $listing_query = new WP_Query([
        'post_type'              => 'product_variant',
        'post_status'            => ['publish', 'draft'],
        'posts_per_page'         => -1,
        'orderby'                => 'ID',
        'order'                  => 'ASC',
        'no_found_rows'          => true,
        'update_post_meta_cache' => true,
        'update_post_term_cache' => false,
    ]);

    error_log('🔥 LISTING 245 DIAGNOSTIC IS RUNNING');

    $debug_listing = get_post(245);

error_log('LISTING 245 DEBUG: ' . print_r([
    'post_exists' => (bool) $debug_listing,
    'post_type' => $debug_listing ? $debug_listing->post_type : null,
    'post_status' => $debug_listing ? $debug_listing->post_status : null,
    'part_id' => get_post_meta(245, '_inventory_variant_part_id', true),
    'condition_id' => get_post_meta(245, '_inventory_variant_condition_id', true),
    'part_term' => get_term(
        (int) get_post_meta(245, '_inventory_variant_part_id', true),
        'part'
    ),
], true));


    foreach ($listing_query->posts as $listing) {

        $formatted_listing = inventory_variant_transform_listing($listing);

        if ($formatted_listing !== null) {
            $product_listings[] = $formatted_listing;
        }

    }


    error_log(
        'BOOTSTRAP | PRODUCT LISTINGS: ' .
        round((microtime(true) - $start) * 1000, 2) .
        ' ms'
    );


    /*
    |--------------------------------------------------------------------------
    | PARTS
    |--------------------------------------------------------------------------
    |
    | Retrieve all Part taxonomy terms, including unused Parts.
    |
    */

    $parts = [];

    $part_terms = get_terms([
        'taxonomy'   => 'part',
        'hide_empty' => false,
        'orderby'    => 'term_id',
        'order'      => 'ASC',
    ]);


    if (!is_wp_error($part_terms)) {

        foreach ($part_terms as $term) {

            $formatted_part = inventory_format_part($term->term_id);

            if ($formatted_part !== null) {
                $parts[] = $formatted_part;
            }

        }

    }


    error_log(
        'BOOTSTRAP | PARTS: ' .
        round((microtime(true) - $start) * 1000, 2) .
        ' ms'
    );


    /*
    |--------------------------------------------------------------------------
    | TAXONOMIES
    |--------------------------------------------------------------------------
    |
    | Retrieve all taxonomy terms required by the inventory application.
    |
    */

    $taxonomies = [
        'brand',
        'shelf',
        'condition',
        'inventory_category',
        'series',
    ];

    $taxonomy_data = [];


    foreach ($taxonomies as $taxonomy) {

        $terms = get_terms([
            'taxonomy'   => $taxonomy,
            'hide_empty' => false,
            'orderby'    => 'term_id',
            'order'      => 'ASC',
        ]);


        if (is_wp_error($terms)) {

            $taxonomy_data[$taxonomy] = [];

            continue;

        }


        $taxonomy_data[$taxonomy] = array_map(
            function ($term) use ($taxonomy) {

                $data = [
                    'id'   => $term->term_id,
                    'name' => html_entity_decode(
                        $term->name,
                        ENT_QUOTES | ENT_HTML5,
                        'UTF-8'
                    ),
                    'slug' => $term->slug,
                ];


                if ($taxonomy === 'condition') {

                    $data['price_percentage'] =
                        inventory_get_condition_price_percentage(
                            $term->slug
                        );

                }


                return $data;

            },
            $terms
        );

    }


    error_log(
        'BOOTSTRAP | TAXONOMIES: ' .
        round((microtime(true) - $start) * 1000, 2) .
        ' ms'
    );


    /*
    |--------------------------------------------------------------------------
    | RESPONSE
    |--------------------------------------------------------------------------
    */

    $response = [

        'products'         => $products,

        'product_listings' => $product_listings,

        'parts'            => $parts,

        'brands'            => $taxonomy_data['brand'] ?? [],

        'shelves'           => $taxonomy_data['shelf'] ?? [],

        'conditions'        => $taxonomy_data['condition'] ?? [],

        'categories'        => $taxonomy_data['inventory_category'] ?? [],

        'series'            => $taxonomy_data['series'] ?? [],

    ];

    // TEMPORARY DEBUG: Product Listing 245

$debug_listing = get_post(245);

$debug_part_id = (int) get_post_meta(
    245,
    '_inventory_variant_part_id',
    true
);

$debug_part_term = get_term($debug_part_id, 'part');

$response['_debug_listing_245'] = [

    'post_exists' => (bool) $debug_listing,

    'post_type' => $debug_listing
        ? $debug_listing->post_type
        : null,

    'post_status' => $debug_listing
        ? $debug_listing->post_status
        : null,

    'in_listing_query' => in_array(
        245,
        wp_list_pluck($listing_query->posts, 'ID')
    ),

    'part_id' => $debug_part_id,

    'part_term_exists' => (
        $debug_part_term &&
        !is_wp_error($debug_part_term)
    ),

    'part_term_error' => is_wp_error($debug_part_term)
        ? $debug_part_term->get_error_message()
        : null,

    'condition_id' => get_post_meta(
        245,
        '_inventory_variant_condition_id',
        true
    ),

];


    /*
    |--------------------------------------------------------------------------
    | PERFORMANCE LOGGING
    |--------------------------------------------------------------------------
    */

    $elapsed = (microtime(true) - $start) * 1000;


    error_log(
        'BOOTSTRAP TOTAL: ' .
        round($elapsed, 2) .
        ' ms'
    );


    error_log(
        'BOOTSTRAP PRODUCTS: ' .
        count($products)
    );


    error_log(
        'BOOTSTRAP PRODUCT LISTINGS: ' .
        count($product_listings)
    );


    error_log(
        'BOOTSTRAP PARTS: ' .
        count($parts)
    );


    error_log(
        'BOOTSTRAP RESPONSE SIZE: ' .
        strlen(wp_json_encode($response)) .
        ' bytes'
    );


    /*
    |--------------------------------------------------------------------------
    | RETURN RESPONSE
    |--------------------------------------------------------------------------
    */

    return rest_ensure_response($response);

}