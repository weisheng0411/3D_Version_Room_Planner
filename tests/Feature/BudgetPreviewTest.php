<?php

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BudgetPreviewTest extends TestCase
{
    public function test_guests_can_open_the_budget_panel_preview(): void
    {
        $response = $this->get(route('budget.preview'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page->component('budget/preview'));
    }
}
