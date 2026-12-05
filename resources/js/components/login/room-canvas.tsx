import { useEffect, useRef } from 'react';
import type { RoomSceneStyle } from '@/components/login/room-scene';

type Props = {
    sceneStyle: RoomSceneStyle;
    className?: string;
};

/**
 * Lazily loads Three.js and mounts the animated 3D room.
 */
export default function RoomCanvas({ sceneStyle, className }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = containerRef.current;

        if (!container) {
            return;
        }

        const reducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        let isCancelled = false;
        let unmount: (() => void) | undefined;

        void import('@/components/login/room-scene').then(
            ({ mountRoomScene }) => {
                if (!isCancelled) {
                    unmount = mountRoomScene(
                        container,
                        sceneStyle,
                        reducedMotion,
                    );
                }
            },
        );

        return () => {
            isCancelled = true;
            unmount?.();
        };
    }, [sceneStyle]);

    return <div ref={containerRef} className={className} aria-hidden="true" />;
}
