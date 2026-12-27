<?php

namespace Tests\Unit;

use App\Support\Taka;
use PHPUnit\Framework\TestCase;

class TakaTest extends TestCase
{
    public function test_groups_digits_in_lakh_and_crore(): void
    {
        $cases = [
            [null, '0.00'], [0, '0.00'], [-0.001, '0.00'], [999.5, '999.50'], [1000, '1,000.00'], [99999, '99,999.00'],
            ['100000', '1,00,000.00'], [2500000, '25,00,000.00'], [123456789.126, '12,34,56,789.13'],
            [-100, '-100.00'], [-250000, '-2,50,000.00'],
        ];

        foreach ($cases as [$amount, $expected]) {
            $this->assertSame($expected, Taka::format($amount));
        }
    }
}
