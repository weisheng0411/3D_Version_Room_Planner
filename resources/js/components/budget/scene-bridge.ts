/**
 * The contract between the Budget Panel and the 3D scene (M2).
 *
 * The panel never touches the scene directly. It announces two things on
 * `window`, and any scene can listen:
 *
 *   roomfit:highlight  detail { sceneId: string | null }
 *     The pointer or keyboard focus is on an item in the panel; light up
 *     that object (null clears it).
 *
 *   roomfit:view       detail { view: 'design' | 'cost' }
 *     Show the room as designed, or tinted by what each object costs.
 *
 * In a scene:
 *   const stop = onHighlight((sceneId) => { ... });
 *   // later: stop();
 */

export type SceneView = 'design' | 'cost';

const HIGHLIGHT = 'roomfit:highlight';
const VIEW = 'roomfit:view';

export function highlightItem(sceneId: string | null): void {
    window.dispatchEvent(new CustomEvent(HIGHLIGHT, { detail: { sceneId } }));
}

export function setSceneView(view: SceneView): void {
    window.dispatchEvent(new CustomEvent(VIEW, { detail: { view } }));
}

export function onHighlight(
    listener: (sceneId: string | null) => void,
): () => void {
    const handle = (event: Event): void =>
        listener(
            (event as CustomEvent<{ sceneId: string | null }>).detail.sceneId,
        );

    window.addEventListener(HIGHLIGHT, handle);

    return () => window.removeEventListener(HIGHLIGHT, handle);
}

export function onSceneView(listener: (view: SceneView) => void): () => void {
    const handle = (event: Event): void =>
        listener((event as CustomEvent<{ view: SceneView }>).detail.view);

    window.addEventListener(VIEW, handle);

    return () => window.removeEventListener(VIEW, handle);
}
