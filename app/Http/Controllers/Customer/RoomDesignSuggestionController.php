<?php

namespace App\Http\Controllers\Customer;

use App\Exceptions\AiServiceException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\SuggestRoomDesignRequest;
use App\Models\DesignProject;
use App\Services\RoomDesignAdvisor;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class RoomDesignSuggestionController extends Controller
{
    /**
     * Ask the AI for a few layouts for this room. Nothing is saved: the
     * customer reviews the options and applies one in the editor.
     */
    public function __invoke(SuggestRoomDesignRequest $request, DesignProject $project, RoomDesignAdvisor $advisor): JsonResponse
    {
        try {
            $suggestions = $advisor->suggest($project, $request->room(), $request->preferences(), $request->pieces());
        } catch (AiServiceException $exception) {
            throw ValidationException::withMessages(['generation' => $exception->getMessage()]);
        }

        return response()->json($suggestions);
    }
}
