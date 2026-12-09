
import { useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Trash2, Image as ImageIcon } from "lucide-react";

import type {
    Product,
    ProductListing,
    Part,
    Term,
} from "../../types";

import ConditionPill from "../UI/ConditionPill";

type ProductPreviewCardProps = {
    product: Product;
    listings: ProductListing[];
    parts: Part[];
    categories: Term[];
    conditions: Term[];
    brands: Term[];
    onEdit: (product: Product) => void;
    onDelete: (product: Product) => void;
};

const slug = (value: string): string =>
    value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

const ProductPreviewCard = ({
    product,
    listings,
    parts,
    categories,
    conditions,
    brands,
    onEdit,
    onDelete,
}: ProductPreviewCardProps) => {
    const [imageFailed, setImageFailed] = useState(false);

    // Find the associated Product Listing
    const listing = listings.find(
        (item) => item.id === product.product_listing_id
    );

    // Find the master Part
    const part = listing
        ? parts.find((item) => item.id === listing.part_id)
        : undefined;

    // Find associated taxonomy terms
    const category = part
        ? categories.find((item) => item.id === part.category_id)
        : undefined;

    const brand = part
        ? brands.find((item) => item.id === part.brand_id)
        : undefined;

    const condition = listing
        ? conditions.find((item) => item.id === listing.condition_id)
        : undefined;

    // Image belongs to the master Part
    const imageUrl = part?.image_url;
    const imageAvailable = Boolean(imageUrl) && !imageFailed;

    const listingTitle =
        listing?.title ||
        product.product_listing_title ||
        product.title ||
        "Untitled Product";

    const productUrl = `/product-listings/${product.product_listing_id
        }/${slug(listingTitle)}`;

    return (
        <div className="product-preview-card">
            {/* IMAGE */}
            <div className="product-preview-card__image">
                {imageAvailable ? (
                    <img
                        src={imageUrl ?? undefined}
                        alt={part?.name || listingTitle}
                        onError={() => setImageFailed(true)}
                    />
                ) : (
                    <div className="product-preview-card__image-placeholder">
                        <ImageIcon size={32} />
                    </div>
                )}
            </div>

            {/* CONTENT */}
            <div className="product-preview-card__content">
                {/* TITLE */}
                <h3 className="product-preview-card__title">
                    <Link to={productUrl}>
                        {listingTitle}
                    </Link>
                </h3>

                {/* PART NUMBER */}
                {part?.part_number && (
                    <div className="product-preview-card__part-number">
                        Part #: {part.part_number}
                    </div>
                )}

                {/* BRAND AND CATEGORY */}
                <div className="product-preview-card__meta">
                    {brand?.name && (
                        <span>{brand.name}</span>
                    )}

                    {category?.name && (
                        <span>{category.name}</span>
                    )}
                </div>

                {/* CONDITION */}
                {condition?.name && (
                    <div className="product-preview-card__condition">
                        <ConditionPill condition={condition.name} />
                    </div>
                )}

                {/* SERIALIZED PRODUCT DETAILS */}
                <div className="product-preview-card__details">
                    <div>
                        <strong>Serial Number:</strong>{" "}
                        {product.serial_number || "-"}
                    </div>

                    <div>
                        <strong>Work Order:</strong>{" "}
                        {product.work_order || "-"}
                    </div>

                    <div>
                        <strong>Shelf:</strong>{" "}
                        {product.shelf?.map((item) => item.name).join(", ") || "-"}
                    </div>

                    <div>
                        <strong>Status:</strong>{" "}
                        {product.inventory_status || "-"}
                    </div>

                    <div>
                        <strong>Tested:</strong>{" "}
                        {product.test_status ? "Yes" : "No"}
                    </div>
                </div>

                {/* LISTING PRICE AND QUANTITY */}
                <div className="product-preview-card__pricing">
                    <strong>
                        {listing?.list_price != null
                            ? `$${Number(listing.list_price).toLocaleString()}`
                            : "-"}
                    </strong>

                    {listing?.quantity != null && (
                        <span>Qty: {listing.quantity}</span>
                    )}
                </div>

                {/* ACTIONS */}
                <div className="product-preview-card__actions">
                    <button
                        type="button"
                        onClick={() => onEdit(product)}
                        aria-label="Edit product"
                    >
                        <Pencil size={16} />
                        Edit
                    </button>

                    <button
                        type="button"
                        onClick={() => onDelete(product)}
                        aria-label="Delete product"
                    >
                        <Trash2 size={16} />
                        Delete
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ProductPreviewCard;
