"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseLongPressOptions {
  onLongPress: () => void;
  onClick?: () => void;
  delay?: number;
}

export function useLongPress({
  onLongPress,
  onClick,
  delay = 600,
}: UseLongPressOptions) {
  const [pressing, setPressing] = useState(false);
  const [progress, setProgress] = useState(0);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const longPressedRef = useRef(false);
  const cancelledRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);

  const onLongPressRef = useRef(onLongPress);
  const onClickRef = useRef(onClick);

  useEffect(() => {
    onLongPressRef.current = onLongPress;
    onClickRef.current = onClick;
  }, [onLongPress, onClick]);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    activePointerIdRef.current = null;
    startPosRef.current = null;
    setPressing(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const tick = useCallback(() => {
    const elapsed = performance.now() - startTimeRef.current;
    const ratio = Math.min(1, elapsed / delay);
    setProgress(ratio);

    if (ratio >= 1) {
      longPressedRef.current = true;
      stopAnimation();
      onLongPressRef.current();
      return;
    }

    rafRef.current = requestAnimationFrame(tick);
  }, [delay, stopAnimation]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      longPressedRef.current = false;
      cancelledRef.current = false;
      activePointerIdRef.current = e.pointerId;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      startTimeRef.current = performance.now();
      setPressing(true);
      setProgress(0);

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(tick);
    },
    [tick],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId || !startPosRef.current) {
        return;
      }
      const dx = e.clientX - startPosRef.current.x;
      const dy = e.clientY - startPosRef.current.y;
      if (Math.hypot(dx, dy) > 10) {
        cancelledRef.current = true;
        stopAnimation();
      }
    },
    [stopAnimation],
  );

  const cancel = useCallback(() => {
    if (activePointerIdRef.current !== null) {
      stopAnimation();
    }
  }, [stopAnimation]);

  const onPointerLeave = useCallback(() => {
    if (activePointerIdRef.current !== null) {
      cancelledRef.current = true;
      stopAnimation();
    }
  }, [stopAnimation]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (longPressedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      longPressedRef.current = false;
      return;
    }
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    onClickRef.current?.();
  }, []);

  const onContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  return {
    pressing,
    progress,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onPointerLeave,
      onClick: handleClick,
      onContextMenu,
    },
  };
}
