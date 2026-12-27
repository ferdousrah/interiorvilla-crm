<?php

namespace App\Support;

/**
 * Formats amounts with lakh/crore grouping, e.g. 12,34,567.00.
 * The PHP counterpart of formatBDT() in resources/js/utils/formatters.js.
 */
class Taka
{
    public static function format(float|int|string|null $amount): string
    {
        [$whole, $decimals] = explode('.', number_format((float) $amount, 2, '.', ''));

        // A comma before the last three digits, then before every two digits.
        $whole = preg_replace('/(?<=\d)(?=(\d{2})*\d{3}$)/', ',', $whole);

        return "{$whole}.{$decimals}";
    }
}
