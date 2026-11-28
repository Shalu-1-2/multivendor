<?php

/* Customer API ke shared helpers */

/** Customer ko dikhane layak product (min selling price, buy price kabhi nahi bhejte). */
function format_shop_product(array $row): array
{
    return [
        'id'          => (int)$row['id'],
        'name'        => $row['name'],
        'brand'       => $row['brand'],
        'description' => $row['description'],
        'image_url'   => $row['image'] ? '/' . $row['image'] : null,
        'unit'        => $row['unit'],
        'price_min'   => $row['price_min'],
        'price_max'   => $row['price_max'],
        'in_stock'    => (float)$row['stock_quantity'] > 0,
    ];
}

/** 10 digit mobile nikalta hai (+91 / 0 hata deta hai). Galat ho to null. */
function clean_mobile($value): ?string
{
    $raw = preg_replace('/[\s\-]/', '', (string)$value);

    if (preg_match('/^(?:\+?91|0)?([6-9][0-9]{9})$/', (string)$raw, $m)) {
        return $m[1];
    }

    return null;
}

/** Quantity: poora number, 1 se 100000 tak. Galat ho to null. */
function clean_quantity($value): ?int
{
    if (!is_numeric($value) || (float)$value != (int)$value) {
        return null;
    }

    $qty = (int)$value;

    return ($qty >= 1 && $qty <= 100000) ? $qty : null;
}
