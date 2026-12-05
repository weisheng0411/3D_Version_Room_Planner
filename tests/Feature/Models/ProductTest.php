<?php

namespace Tests\Feature\Models;

use App\Models\Product;
use App\Models\ProjectItem;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductTest extends TestCase
{
    use RefreshDatabase;

    public function test_published_scope_excludes_drafts(): void
    {
        $published = Product::factory()->published()->create();
        Product::factory()->create();

        $this->assertSame([$published->id], Product::published()->pluck('id')->all());
    }

    public function test_a_product_placed_in_a_project_cannot_be_deleted(): void
    {
        $item = ProjectItem::factory()->create();

        $this->expectException(QueryException::class);

        $item->product->delete();
    }
}
