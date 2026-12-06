<p align="center">
  <img src="public/images/brand/planova-mark.svg" width="64" height="64" alt="">
</p>

<h1 align="center">Planova</h1>

<p align="center"><strong>Plan your room in 3D. Know what fits and what it costs.</strong></p>

<p align="center">
  A room planner and furniture marketplace for Malaysia, built around real dimensions and budgets in MYR.
</p>

<p align="center">
  <a href="#what-you-can-do">Product</a> ·
  <a href="#how-ai-design-works">AI design</a> ·
  <a href="#local-setup">Local setup</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#development-checks">Checks</a>
</p>

![Furnished living room from the Planova landing page](public/images/home/budget-living-room.jpg)

## What you can do

| For customers | For furniture providers |
| --- | --- |
| Start with room dimensions, a room photo, or an uploaded 3D room model. | Create and manage draft listings for new and second-hand furniture. |
| Browse published furniture by name, brand, category, and condition. | Add prices in MYR, physical dimensions, product photos, and a GLB or glTF model. |
| Place, move, and rotate catalogue furniture in 3D. See conflicts and compare lower-priced alternatives. | Preview and size the 3D model before publishing it to the marketplace. |
| Generate furnishing options, apply one to the room, and save or duplicate the project. | Publish or unpublish listings from the provider dashboard. |

### Try the customer flow

1. Register as a **customer** and create a project. Enter measurements manually for the quickest start.
2. Open the editor, select a budget range, and add a few pieces from the catalogue.
3. Move and rotate the furniture, review the total, and try a lower-priced replacement.
4. With Gemini configured, open **Design with AI**, choose your preferences, and apply a suggested layout.
5. Save the project and reopen it from your dashboard.

The sample catalogue provides furniture models and prices for this walkthrough. To try the seller workflow, register a separate **provider** account and publish a listing with a model and verified dimensions.

## How AI design works

| Stage | What happens |
| --- | --- |
| Room from photo | Gemini estimates a simple room shell, including dimensions, floor finish, and visible doors and windows. The customer reviews and corrects the estimates before creating the project. |
| Furniture selection | Gemini receives room context, preferences, and eligible published products. It proposes combinations using catalogue product IDs. |
| Layout and pricing | Laravel checks product IDs and prices against the database. The layout planner works around existing furniture and recorded openings and leaves out pieces it cannot place. |
| Review | Applying a suggestion adds the proposed pieces to the editor. The customer can adjust the layout before saving. |

The AI budget applies to **newly suggested furniture**. The editor total includes all catalogue pieces currently placed in the room. Listed prices are planning estimates. Checkout, payment, and delivery booking are outside the current workflow.

## Local setup

### Requirements

- PHP 8.4.1 or newer within the 8.4 series used by CI, with PDO SQLite enabled
- Composer 2
- Node.js 22.18+ within the 22 series used by CI, with npm
- A browser with WebGL support for the 3D editor

### Install and run

```bash
git clone https://github.com/weisheng0411/3D_Version_Room_Planner.git
cd 3D_Version_Room_Planner

touch database/database.sqlite
composer setup
php artisan storage:link
php artisan db:seed --class=SampleCatalogSeeder

composer dev
```

Open [localhost:8000](http://localhost:8000) and register for the role you want to try. The setup script installs dependencies, creates the local environment file if needed, generates an application key, runs migrations, and builds frontend assets. Run it on a fresh checkout because it generates the application key.

If the combined development command is unavailable, run `php artisan serve` and `npm run dev` in separate terminals. The project's Artisan server command raises PHP's local request limits for larger model uploads.

### Enable AI features

Set these keys in your local `.env`:

```dotenv
GEMINI_API_KEY=
GEMINI_MODEL=gemini-flash-lite-latest
```

Put your Gemini API key in `GEMINI_API_KEY` and use a model available to your account. The key enables **Room from photo** and **Design with AI**. Manual room creation, the editor, marketplace browsing, and seller listings work without it. Photo analysis sends the uploaded room image to Gemini.

## Architecture

Planova uses **Laravel 13**, **Inertia 3**, **React 19**, **TypeScript**, **Three.js**, and **Tailwind CSS 4**. Laravel handles authentication, authorization, validation, and persistence. Inertia connects Laravel routes to React pages. Three.js renders the room editor and model previews in the browser.

| Area | Where to start |
| --- | --- |
| Customer, provider, and marketplace routes | [routes/web.php](routes/web.php) |
| 3D editor and budget controls | [Project editor](resources/js/pages/customer/projects/show.tsx) · [Three.js scene](resources/js/lib/three/editor-scene.ts) |
| AI and deterministic placement | [RoomDesignAdvisor](app/Services/RoomDesignAdvisor.php) · [RoomLayoutPlanner](app/Services/RoomLayoutPlanner.php) · [RoomPhotoAnalyser](app/Services/RoomPhotoAnalyser.php) |
| Models and media | [Eloquent models](app/Models) · [PublicMedia](app/Support/PublicMedia.php) |
| Sample catalogue | [Seeder](database/seeders/SampleCatalogSeeder.php) · [Sample models](database/seeders/sample-models) |
| Automated tests and CI | [tests](tests) · [GitHub Actions](.github/workflows/tests.yml) |

Local development uses SQLite and Laravel's public storage disk. The current production implementation stores media in database chunks and streams it through Laravel. Before using a public deployment with real room photos, review project-media access and draft retention for your deployment.

## Development checks

```bash
npm run check          # Frontend formatting and lint checks
npm run types:check    # TypeScript
php artisan test       # PHPUnit
composer types:check   # PHPStan / Larastan
npm run build          # Production frontend assets
```

GitHub Actions runs `composer ci:check`, which includes frontend checks, TypeScript, PHP formatting, PHP static analysis, and PHPUnit. For changes to planning or pricing, start with [RoomLayoutPlannerTest](tests/Unit/RoomLayoutPlannerTest.php) and [RoomDesignSuggestionTest](tests/Feature/Customer/RoomDesignSuggestionTest.php).
