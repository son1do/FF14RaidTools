import React, { useRef, useState } from 'react';
import {
  ArenaConfig,
  ArrowObject,
  BoardObject,
  CANVAS_CENTER,
  CANVAS_SIZE,
  ContentCategory,
  EditorTool,
  LaserStroke,
  PeerPresence,
  PenPoint,
  WAYMARK_STYLES,
} from '../types/raid';
import { createArrowObject, createPenObject, createTextObject, uid } from '../lib/defaults';
import { getJobIconUrl, getRoleTheme } from '../lib/jobs';
import { DEBUFF_MAP, getDiceStyle, TARGET_MARKER_MAP } from '../lib/markers';

interface RaidCanvasProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  arena: ArenaConfig;
  contentName: string;
  contentCategory: ContentCategory;
  phaseTitle: string;
  objects: BoardObject[];
  selectedIds: string[];
  snapToGrid: boolean;
  zoom: number;
  readOnly?: boolean;
  activeTool: EditorTool;
  lineToolStyle: 'arrow' | 'line' | 'tether';
  penColor: string;
  penWidth: number;
  laserStrokes: LaserStroke[];
  nowMs: number;
  peers: PeerPresence[];
  activeSlideId: string;
  onSelectIds: (ids: string[]) => void;
  onCreateObject: (obj: BoardObject, switchToSelect?: boolean) => void;
  onEmitLaser: (strokeId: string, points: PenPoint[]) => void;
  onUpdateObject: (id: string, patch: Partial<BoardObject>, commit?: boolean) => void;
  onBatchUpdateObjects: (
    updates: { id: string; patch: Partial<BoardObject> }[],
    commit?: boolean
  ) => void;
  onCursorMove: (cursor?: { x: number; y: number }) => void;
}

type DragState =
  | {
      kind: 'move_group';
      startMouseX: number;
      startMouseY: number;
      items: {
        id: string;
        origX: number;
        origY: number;
        origEndX?: number;
        origEndY?: number;
      }[];
    }
  | {
      kind: 'marquee';
      startX: number;
      startY: number;
      currX: number;
      currY: number;
      additive: boolean;
      baseIds: string[];
    }
  | {
      kind: 'rotate';
      id: string;
      centerX: number;
      centerY: number;
    }
  | {
      kind: 'arrow_start' | 'arrow_end';
      id: string;
    };

function snap(val: number, enabled: boolean, step = 20): number {
  return enabled ? Math.round(val / step) * step : Math.round(val);
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeConePath(r: number, angleDeg: number): string {
  const half = Math.min(Math.max(angleDeg, 5), 355) / 2;
  const start = polarToCartesian(0, 0, r, -half);
  const end = polarToCartesian(0, 0, r, half);
  const largeArc = angleDeg > 180 ? 1 : 0;
  return `M 0 0 L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

function describeDonutPath(outerR: number, innerR: number): string {
  const rOut = Math.max(outerR, innerR + 4);
  const rIn = Math.max(0, innerR);
  return [
    `M 0 ${-rOut} A ${rOut} ${rOut} 0 1 0 0 ${rOut} A ${rOut} ${rOut} 0 1 0 0 ${-rOut} Z`,
    rIn > 0
      ? `M 0 ${-rIn} A ${rIn} ${rIn} 0 1 1 0 ${rIn} A ${rIn} ${rIn} 0 1 1 0 ${-rIn} Z`
      : '',
  ].join(' ');
}

function getRotateHandleDistance(obj: BoardObject): number {
  switch (obj.type) {
    case 'boss':
      return obj.radius + 32;
    case 'aoe_cone':
      return obj.radius + 26;
    case 'aoe_line':
      return obj.length + 26;
    case 'aoe_cross':
      return obj.length / 2 + 26;
    case 'aoe_circle':
    case 'aoe_safe':
      return obj.radius + 26;
    case 'aoe_donut':
      return obj.outerRadius + 26;
    case 'mechanic':
      return obj.radius + 26;
    case 'role':
      return obj.size + 26;
    case 'waymark':
      return obj.size + 24;
    case 'marker':
    case 'dice':
    case 'debuff':
    case 'image':
      return obj.size + 24;
    case 'castbar':
      return 44;
    default:
      return 48;
  }
}

export const RaidCanvas: React.FC<RaidCanvasProps> = ({
  svgRef,
  arena,
  contentName,
  contentCategory,
  phaseTitle,
  objects,
  selectedIds,
  snapToGrid,
  zoom,
  readOnly = false,
  activeTool,
  lineToolStyle,
  penColor,
  penWidth,
  laserStrokes,
  nowMs,
  peers,
  activeSlideId,
  onSelectIds,
  onCreateObject,
  onEmitLaser,
  onUpdateObject,
  onBatchUpdateObjects,
  onCursorMove,
}) => {
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [draftPen, setDraftPen] = useState<PenPoint[] | null>(null);
  const [draftLaser, setDraftLaser] = useState<{ id: string; points: PenPoint[] } | null>(null);
  const [draftLine, setDraftLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const hasMovedRef = useRef(false);
  const lastLaserEmitRef = useRef(0);

  const getSvgCoords = (e: React.PointerEvent<SVGElement>): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: CANVAS_CENTER, y: CANVAS_CENTER };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    return { x, y };
  };

  const handlePointerDownObject = (e: React.PointerEvent<SVGGElement>, obj: BoardObject) => {
    if (readOnly || activeTool !== 'select') return;
    e.stopPropagation();

    let nextSelected: string[];
    if (e.shiftKey) {
      if (selectedIds.includes(obj.id)) {
        nextSelected = selectedIds.filter((id) => id !== obj.id);
        onSelectIds(nextSelected);
        return;
      } else {
        nextSelected = [...selectedIds, obj.id];
      }
    } else if (selectedIds.includes(obj.id)) {
      nextSelected = selectedIds;
    } else {
      nextSelected = [obj.id];
    }

    onSelectIds(nextSelected);

    const movable = objects.filter((o) => nextSelected.includes(o.id) && !o.locked && !o.hidden);
    if (movable.length === 0) return;

    const pt = getSvgCoords(e);
    hasMovedRef.current = false;
    (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);

    setDragState({
      kind: 'move_group',
      startMouseX: pt.x,
      startMouseY: pt.y,
      items: movable.map((o) => ({
        id: o.id,
        origX: o.x,
        origY: o.y,
        origEndX: o.type === 'arrow' ? o.endX : undefined,
        origEndY: o.type === 'arrow' ? o.endY : undefined,
      })),
    });
  };

  const handlePointerDownCanvas = (e: React.PointerEvent<SVGSVGElement>) => {
    if (readOnly) return;
    const pt = getSvgCoords(e);
    if (activeTool === 'select') {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      const additive = e.shiftKey;
      if (!additive) onSelectIds([]);
      setDragState({
        kind: 'marquee',
        startX: pt.x,
        startY: pt.y,
        currX: pt.x,
        currY: pt.y,
        additive,
        baseIds: additive ? selectedIds : [],
      });
      return;
    }
    if (activeTool === 'text') {
      onCreateObject(createTextObject(snap(pt.x, snapToGrid), snap(pt.y, snapToGrid)), true);
      return;
    }
    if (activeTool === 'pen') {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      setDraftPen([{ x: pt.x, y: pt.y }]);
      return;
    }
    if (activeTool === 'laser') {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      const id = uid('laser');
      const initialPts = [{ x: Math.round(pt.x), y: Math.round(pt.y) }];
      setDraftLaser({ id, points: initialPts });
      lastLaserEmitRef.current = Date.now();
      onEmitLaser(id, initialPts);
      return;
    }
    if (activeTool === 'line') {
      (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
      const sx = snap(pt.x, snapToGrid);
      const sy = snap(pt.y, snapToGrid);
      setDraftLine({ x1: sx, y1: sy, x2: sx, y2: sy });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getSvgCoords(e);
    onCursorMove({ x: Math.round(pt.x), y: Math.round(pt.y) });

    if (draftPen) {
      const last = draftPen[draftPen.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 3) {
        setDraftPen((prev) => (prev ? [...prev, { x: pt.x, y: pt.y }] : prev));
      }
      return;
    }

    if (draftLaser) {
      const last = draftLaser.points[draftLaser.points.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 4) {
        const nextPts = [...draftLaser.points.slice(-60), { x: Math.round(pt.x), y: Math.round(pt.y) }];
        setDraftLaser({ id: draftLaser.id, points: nextPts });
        const now = Date.now();
        if (now - lastLaserEmitRef.current >= 65) {
          lastLaserEmitRef.current = now;
          onEmitLaser(draftLaser.id, nextPts);
        }
      }
      return;
    }

    if (draftLine) {
      let x2 = snap(pt.x, snapToGrid);
      let y2 = snap(pt.y, snapToGrid);
      if (e.shiftKey) {
        const dx = x2 - draftLine.x1;
        const dy = y2 - draftLine.y1;
        const len = Math.hypot(dx, dy);
        const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        x2 = Math.round(draftLine.x1 + len * Math.cos(angle));
        y2 = Math.round(draftLine.y1 + len * Math.sin(angle));
      }
      setDraftLine((prev) => (prev ? { ...prev, x2, y2 } : prev));
      return;
    }

    if (!dragState) return;
    hasMovedRef.current = true;

    if (dragState.kind === 'marquee') {
      const minX = Math.min(dragState.startX, pt.x);
      const maxX = Math.max(dragState.startX, pt.x);
      const minY = Math.min(dragState.startY, pt.y);
      const maxY = Math.max(dragState.startY, pt.y);
      setDragState({ ...dragState, currX: pt.x, currY: pt.y });

      if (maxX - minX > 4 || maxY - minY > 4) {
        const hitIds = objects
          .filter((o) => {
            if (o.hidden) return false;
            if (o.type === 'arrow') {
              const cx = (o.x + o.endX) / 2;
              const cy = (o.y + o.endY) / 2;
              return (
                (o.x >= minX && o.x <= maxX && o.y >= minY && o.y <= maxY) ||
                (o.endX >= minX && o.endX <= maxX && o.endY >= minY && o.endY <= maxY) ||
                (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY)
              );
            }
            return o.x >= minX && o.x <= maxX && o.y >= minY && o.y <= maxY;
          })
          .map((o) => o.id);
        const merged = Array.from(new Set([...dragState.baseIds, ...hitIds]));
        onSelectIds(merged);
      }
      return;
    }

    if (dragState.kind === 'move_group') {
      const rawDx = pt.x - dragState.startMouseX;
      const rawDy = pt.y - dragState.startMouseY;
      const first = dragState.items[0];
      const snappedFirstX = snap(first.origX + rawDx, snapToGrid);
      const snappedFirstY = snap(first.origY + rawDy, snapToGrid);
      const appliedDx = snappedFirstX - first.origX;
      const appliedDy = snappedFirstY - first.origY;

      const updates = dragState.items.map((item) => {
        if (item.origEndX !== undefined && item.origEndY !== undefined) {
          return {
            id: item.id,
            patch: {
              x: item.origX + appliedDx,
              y: item.origY + appliedDy,
              endX: item.origEndX + appliedDx,
              endY: item.origEndY + appliedDy,
            } as Partial<ArrowObject>,
          };
        }
        return {
          id: item.id,
          patch: {
            x: item.origX + appliedDx,
            y: item.origY + appliedDy,
          },
        };
      });
      onBatchUpdateObjects(updates, false);
    } else if (dragState.kind === 'rotate') {
      const angleRad = Math.atan2(pt.y - dragState.centerY, pt.x - dragState.centerX);
      let angleDeg = (angleRad * 180) / Math.PI + 90;
      if (angleDeg < 0) angleDeg += 360;
      if (e.shiftKey || snapToGrid) {
        angleDeg = Math.round(angleDeg / 15) * 15;
      } else {
        angleDeg = Math.round(angleDeg);
      }
      onUpdateObject(dragState.id, { rotation: angleDeg % 360 }, false);
    } else if (dragState.kind === 'arrow_start') {
      onUpdateObject(
        dragState.id,
        { x: snap(pt.x, snapToGrid), y: snap(pt.y, snapToGrid) },
        false
      );
    } else if (dragState.kind === 'arrow_end') {
      onUpdateObject(
        dragState.id,
        { endX: snap(pt.x, snapToGrid), endY: snap(pt.y, snapToGrid) } as Partial<ArrowObject>,
        false
      );
    }
  };

  const handlePointerUp = () => {
    if (draftPen) {
      if (draftPen.length >= 2) {
        onCreateObject(createPenObject(draftPen, penColor, penWidth), false);
      }
      setDraftPen(null);
      return;
    }
    if (draftLaser) {
      if (draftLaser.points.length >= 1) {
        onEmitLaser(draftLaser.id, draftLaser.points);
      }
      setDraftLaser(null);
      return;
    }
    if (draftLine) {
      if (Math.hypot(draftLine.x2 - draftLine.x1, draftLine.y2 - draftLine.y1) >= 12) {
        onCreateObject(
          createArrowObject(
            draftLine.x1,
            draftLine.y1,
            draftLine.x2,
            draftLine.y2,
            lineToolStyle
          ),
          false
        );
      }
      setDraftLine(null);
      return;
    }
    if (dragState && hasMovedRef.current && dragState.kind !== 'marquee') {
      if (dragState.kind === 'move_group') {
        onBatchUpdateObjects([], true);
      } else {
        const target = objects.find((o) => o.id === dragState.id);
        if (target) {
          onUpdateObject(target.id, {}, true);
        }
      }
    }
    setDragState(null);
  };

  const arenaHalf = arena.size / 2;
  const arenaMin = CANVAS_CENTER - arenaHalf;

  const renderGrid = () => {
    if (!arena.gridEnabled) return null;
    const divs = Math.max(2, arena.gridDivisions);
    const lines: React.ReactNode[] = [];

    if (arena.shape === 'circle') {
      // Concentric circles
      const rings = 4;
      for (let i = 1; i < rings; i++) {
        lines.push(
          <circle
            key={`ring-${i}`}
            cx={CANVAS_CENTER}
            cy={CANVAS_CENTER}
            r={(arenaHalf * i) / rings}
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        );
      }
      // Radial lines
      for (let i = 0; i < divs; i++) {
        const angle = (360 / divs) * i;
        const p = polarToCartesian(CANVAS_CENTER, CANVAS_CENTER, arenaHalf, angle);
        lines.push(
          <line
            key={`rad-${i}`}
            x1={CANVAS_CENTER}
            y1={CANVAS_CENTER}
            x2={p.x}
            y2={p.y}
            stroke={angle % 90 === 0 ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.14)'}
            strokeWidth={angle % 90 === 0 ? '1.2' : '1'}
          />
        );
      }
    } else {
      const step = arena.size / divs;
      for (let i = 1; i < divs; i++) {
        const pos = arenaMin + step * i;
        const isCenter = i === divs / 2;
        lines.push(
          <line
            key={`v-${i}`}
            x1={pos}
            y1={arenaMin}
            x2={pos}
            y2={arenaMin + arena.size}
            stroke={isCenter ? 'rgba(148, 163, 184, 0.32)' : 'rgba(148, 163, 184, 0.15)'}
            strokeWidth={isCenter ? '1.3' : '1'}
          />,
          <line
            key={`h-${i}`}
            x1={arenaMin}
            y1={pos}
            x2={arenaMin + arena.size}
            y2={pos}
            stroke={isCenter ? 'rgba(148, 163, 184, 0.32)' : 'rgba(148, 163, 184, 0.15)'}
            strokeWidth={isCenter ? '1.3' : '1'}
          />
        );
      }
    }
    return <g pointerEvents="none">{lines}</g>;
  };

  const renderCardinals = () => {
    if (!arena.showCardinals) return null;
    const offset = arenaHalf + 26;
    const items = [
      { label: 'N', x: CANVAS_CENTER, y: CANVAS_CENTER - offset, highlight: true },
      { label: 'E', x: CANVAS_CENTER + offset, y: CANVAS_CENTER, highlight: false },
      { label: 'S', x: CANVAS_CENTER, y: CANVAS_CENTER + offset, highlight: false },
      { label: 'W', x: CANVAS_CENTER - offset, y: CANVAS_CENTER, highlight: false },
    ];
    return (
      <g pointerEvents="none">
        {items.map((c) => (
          <text
            key={c.label}
            x={c.x}
            y={c.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill={c.highlight ? '#f59e0b' : '#94a3b8'}
            fontSize="16"
            fontWeight="700"
            letterSpacing="0.08em"
          >
            {c.label}
          </text>
        ))}
      </g>
    );
  };

  const renderObject = (obj: BoardObject) => {
    const isSelected = selectedIds.includes(obj.id);
    const isSingleSelected = isSelected && selectedIds.length === 1;

    if (obj.type === 'arrow') {
      const isTether = obj.style === 'tether';
      const isPlainLine = obj.style === 'line';
      const dashArray =
        obj.strokeStyle === 'dotted'
          ? `2 ${Math.max(6, obj.strokeWidth * 2)}`
          : obj.strokeStyle === 'dashed' || (!obj.strokeStyle && obj.dashed)
          ? '10 8'
          : undefined;
      const dx = obj.endX - obj.x;
      const dy = obj.endY - obj.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const headLen = Math.max(14, obj.strokeWidth * 3.5);
      const headWidth = Math.max(9, obj.strokeWidth * 2.2);
      const tipX = obj.endX;
      const tipY = obj.endY;
      const baseX = tipX - ux * headLen;
      const baseY = tipY - uy * headLen;
      const leftX = baseX - uy * headWidth;
      const leftY = baseY + ux * headWidth;
      const rightX = baseX + uy * headWidth;
      const rightY = baseY - ux * headWidth;

      return (
        <g
          key={obj.id}
          opacity={obj.opacity}
          onPointerDown={(e) => handlePointerDownObject(e, obj)}
          className={obj.locked ? 'cursor-not-allowed' : 'cursor-move'}
        >
          {/* Hitbox */}
          <line
            x1={obj.x}
            y1={obj.y}
            x2={obj.endX}
            y2={obj.endY}
            stroke="transparent"
            strokeWidth={Math.max(18, obj.strokeWidth + 14)}
          />
          {isTether ? (
            <>
              <line
                x1={obj.x}
                y1={obj.y}
                x2={obj.endX}
                y2={obj.endY}
                stroke={obj.color}
                strokeOpacity={0.35}
                strokeWidth={obj.strokeWidth + 8}
                strokeLinecap="round"
              />
              <line
                x1={obj.x}
                y1={obj.y}
                x2={obj.endX}
                y2={obj.endY}
                stroke={obj.color}
                strokeWidth={obj.strokeWidth}
                strokeLinecap="round"
                strokeDasharray={dashArray}
              />
              <line
                x1={obj.x}
                y1={obj.y}
                x2={obj.endX}
                y2={obj.endY}
                stroke="#ffffff"
                strokeOpacity={0.75}
                strokeWidth={Math.max(1.5, obj.strokeWidth * 0.35)}
                strokeLinecap="round"
                strokeDasharray={dashArray}
              />
              <circle cx={obj.x} cy={obj.y} r={obj.strokeWidth + 1.5} fill={obj.color} stroke="#ffffff" strokeWidth={1.5} />
              <circle cx={obj.endX} cy={obj.endY} r={obj.strokeWidth + 1.5} fill={obj.color} stroke="#ffffff" strokeWidth={1.5} />
            </>
          ) : isPlainLine ? (
            <line
              x1={obj.x}
              y1={obj.y}
              x2={obj.endX}
              y2={obj.endY}
              stroke={obj.color}
              strokeWidth={obj.strokeWidth}
              strokeLinecap="round"
              strokeDasharray={dashArray}
            />
          ) : (
            <>
              <line
                x1={obj.x}
                y1={obj.y}
                x2={baseX}
                y2={baseY}
                stroke={obj.color}
                strokeWidth={obj.strokeWidth}
                strokeLinecap="round"
                strokeDasharray={dashArray}
              />
              <polygon points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`} fill={obj.color} />
            </>
          )}
          {isSelected && (
            <g data-export-ignore="true">
              <circle
                cx={obj.x}
                cy={obj.y}
                r={7}
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth={2.5}
                className="cursor-grab"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (obj.locked) return;
                  hasMovedRef.current = false;
                  setDragState({ kind: 'arrow_start', id: obj.id });
                }}
              />
              <circle
                cx={obj.endX}
                cy={obj.endY}
                r={7}
                fill="#0f172a"
                stroke="#fbbf24"
                strokeWidth={2.5}
                className="cursor-grab"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (obj.locked) return;
                  hasMovedRef.current = false;
                  setDragState({ kind: 'arrow_end', id: obj.id });
                }}
              />
            </g>
          )}
        </g>
      );
    }

    return (
      <g
        key={obj.id}
        transform={`translate(${obj.x}, ${obj.y}) rotate(${obj.rotation})`}
        opacity={obj.opacity}
        onPointerDown={(e) => handlePointerDownObject(e, obj)}
        className={obj.locked ? 'cursor-not-allowed' : 'cursor-move'}
      >
        {obj.type === 'aoe_circle' && (
          <g filter="url(#ff14-glow)">
            <circle
              cx={0}
              cy={0}
              r={obj.radius}
              fill={obj.color}
              fillOpacity={0.28}
              stroke={obj.color}
              strokeWidth={3}
            />
            <circle
              cx={0}
              cy={0}
              r={obj.radius}
              fill="url(#ff14-aoe-rim)"
              fillOpacity={0.65}
            />
            <circle
              cx={0}
              cy={0}
              r={Math.max(4, obj.radius - 5)}
              fill="none"
              stroke="#fef08a"
              strokeOpacity={0.78}
              strokeWidth={1.6}
            />
            <circle
              cx={0}
              cy={0}
              r={Math.max(4, obj.radius * 0.5)}
              fill="none"
              stroke="#fde047"
              strokeOpacity={0.25}
              strokeWidth={1}
              strokeDasharray="6 6"
            />
          </g>
        )}

        {obj.type === 'aoe_donut' && (
          <g filter="url(#ff14-glow)">
            <path
              d={describeDonutPath(obj.outerRadius, obj.innerRadius)}
              fill={obj.color}
              fillOpacity={0.36}
              fillRule="evenodd"
              stroke={obj.color}
              strokeWidth={3}
            />
            <circle
              cx={0}
              cy={0}
              r={Math.max(4, obj.outerRadius - 5)}
              fill="none"
              stroke="#fef08a"
              strokeOpacity={0.75}
              strokeWidth={1.5}
            />
            <circle
              cx={0}
              cy={0}
              r={obj.innerRadius + 4}
              fill="none"
              stroke="#fef08a"
              strokeOpacity={0.85}
              strokeWidth={1.8}
            />
            <circle
              cx={0}
              cy={0}
              r={obj.innerRadius}
              fill="none"
              stroke="#ffffff"
              strokeOpacity={0.75}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
          </g>
        )}

        {obj.type === 'aoe_cone' && (
          <g filter="url(#ff14-glow)">
            <path
              d={describeConePath(obj.radius, obj.angle)}
              fill={obj.color}
              fillOpacity={0.36}
              stroke={obj.color}
              strokeWidth={3}
              strokeLinejoin="round"
            />
            <path
              d={describeConePath(Math.max(10, obj.radius - 5), Math.max(5, obj.angle - 2))}
              fill="none"
              stroke="#fef08a"
              strokeOpacity={0.75}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          </g>
        )}

        {obj.type === 'aoe_line' && (
          <g filter="url(#ff14-glow)">
            <rect
              x={-obj.width / 2}
              y={-obj.length}
              width={obj.width}
              height={obj.length}
              fill={obj.color}
              fillOpacity={0.35}
              stroke={obj.color}
              strokeWidth={3}
              rx={4}
            />
            <rect
              x={-obj.width / 2 + 4}
              y={-obj.length + 4}
              width={Math.max(4, obj.width - 8)}
              height={Math.max(4, obj.length - 8)}
              fill="none"
              stroke="#fef08a"
              strokeOpacity={0.75}
              strokeWidth={1.5}
              rx={2}
            />
            {/* Directional chevrons along the beam */}
            {[0.25, 0.5, 0.75].map((t) => (
              <polyline
                key={t}
                points={`${-obj.width * 0.22},${-obj.length * t + 7} 0,${-obj.length * t - 5} ${obj.width * 0.22},${-obj.length * t + 7}`}
                fill="none"
                stroke="#fef08a"
                strokeOpacity={0.5}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>
        )}

        {obj.type === 'aoe_cross' && (() => {
          const hw = obj.width / 2;
          const hl = obj.length / 2;
          const path = `M ${-hw} ${-hl} L ${hw} ${-hl} L ${hw} ${-hw} L ${hl} ${-hw} L ${hl} ${hw} L ${hw} ${hw} L ${hw} ${hl} L ${-hw} ${hl} L ${-hw} ${hw} L ${-hl} ${hw} L ${-hl} ${-hw} L ${-hw} ${-hw} Z`;
          return (
            <g filter="url(#ff14-glow)">
              <path
                d={path}
                fill={obj.color}
                fillOpacity={0.36}
                stroke={obj.color}
                strokeWidth={3}
                strokeLinejoin="round"
              />
              <path
                d={path}
                fill="none"
                stroke="#fef08a"
                strokeOpacity={0.72}
                strokeWidth={1.4}
                transform="scale(0.97)"
              />
            </g>
          );
        })()}

        {obj.type === 'aoe_safe' && (
          <g filter="url(#ff14-glow)">
            <circle
              cx={0}
              cy={0}
              r={obj.radius}
              fill="url(#ff14-safe-radial)"
              stroke={obj.color}
              strokeWidth={2.8}
              strokeDasharray="8 5"
            />
            <circle
              cx={0}
              cy={0}
              r={Math.max(6, obj.radius - 6)}
              fill="none"
              stroke="#bbf7d0"
              strokeOpacity={0.7}
              strokeWidth={1.3}
            />
            <g transform={`rotate(${-obj.rotation})`}>
              <text
                x={0}
                y={1}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#dcfce7"
                stroke="#052e16"
                strokeWidth={3}
                paintOrder="stroke"
                fontSize={Math.max(13, Math.min(22, obj.radius * 0.34))}
                fontWeight="800"
              >
                {obj.label || '安置'}
              </text>
            </g>
          </g>
        )}

        {obj.type === 'mechanic' && (
          <g filter="url(#ff14-glow)">
            {obj.mechanicKind === 'stack' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.14}
                  stroke={obj.color}
                  strokeWidth={2.8}
                  strokeDasharray="8 5"
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.32}
                  fill={obj.color}
                  fillOpacity={0.35}
                  stroke="#fef9c3"
                  strokeWidth={2}
                />
                {[0, 90, 180, 270].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    {/* Double FF14-style inward chevron arrows */}
                    <polygon
                      points={`0,${-obj.radius * 0.38} -10,${-obj.radius * 0.66} 10,${-obj.radius * 0.66}`}
                      fill={obj.color}
                      stroke="#fef9c3"
                      strokeWidth={1.2}
                    />
                    <polyline
                      points={`-12,${-obj.radius * 0.9} 0,${-obj.radius * 0.68} 12,${-obj.radius * 0.9}`}
                      fill="none"
                      stroke="#fef08a"
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ))}
                <circle cx={0} cy={0} r={6} fill="#ffffff" />
              </g>
            )}

            {obj.mechanicKind === 'pair_stack' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.16}
                  stroke={obj.color}
                  strokeWidth={2.6}
                  strokeDasharray="6 4"
                />
                {[0, 180].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <polygon
                      points={`0,${-obj.radius * 0.38} -9,${-obj.radius * 0.72} 9,${-obj.radius * 0.72}`}
                      fill={obj.color}
                      stroke="#fef9c3"
                      strokeWidth={1.2}
                    />
                    <polyline
                      points={`-10,${-obj.radius * 0.94} 0,${-obj.radius * 0.74} 10,${-obj.radius * 0.94}`}
                      fill="none"
                      stroke="#fef08a"
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                ))}
                <g transform={`rotate(${-obj.rotation})`}>
                  <circle cx={0} cy={0} r={13} fill="#0f172a" stroke={obj.color} strokeWidth={2} />
                  <text
                    x={0}
                    y={0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#fef08a"
                    fontSize={12}
                    fontWeight="900"
                  >
                    ×2
                  </text>
                </g>
              </g>
            )}

            {obj.mechanicKind === 'proximity' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill="url(#ff14-prox-radial)"
                  stroke={obj.color}
                  strokeWidth={2.2}
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.72}
                  fill="none"
                  stroke="#e9d5ff"
                  strokeOpacity={0.75}
                  strokeWidth={2}
                  strokeDasharray="6 5"
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.44}
                  fill="none"
                  stroke="#f3e8ff"
                  strokeOpacity={0.9}
                  strokeWidth={2}
                />
                <circle cx={0} cy={0} r={obj.radius * 0.2} fill="#ffffff" fillOpacity={0.95} />
              </g>
            )}

            {obj.mechanicKind === 'spread' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.14}
                  stroke={obj.color}
                  strokeWidth={2.5}
                  strokeDasharray="7 5"
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.35}
                  fill={obj.color}
                  fillOpacity={0.22}
                  stroke="#e0f2fe"
                  strokeWidth={1.5}
                />
                {[45, 135, 225, 315].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <line
                      x1={0}
                      y1={-obj.radius * 0.42}
                      x2={0}
                      y2={-obj.radius * 0.78}
                      stroke={obj.color}
                      strokeWidth={2.6}
                    />
                    <polygon
                      points={`0,${-obj.radius * 0.95} -7,${-obj.radius * 0.68} 7,${-obj.radius * 0.68}`}
                      fill={obj.color}
                      stroke="#e0f2fe"
                      strokeWidth={1}
                    />
                  </g>
                ))}
              </g>
            )}

            {obj.mechanicKind === 'tower' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.26}
                  stroke={obj.color}
                  strokeWidth={3.5}
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.78}
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth={2}
                  strokeDasharray="8 4"
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.34}
                  fill="#fef08a"
                  fillOpacity={0.45}
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                {[0, 90, 180, 270].map((deg) => (
                  <line
                    key={deg}
                    x1={0}
                    y1={-obj.radius * 0.38}
                    x2={0}
                    y2={-obj.radius * 0.92}
                    stroke="#fef08a"
                    strokeWidth={2.2}
                    transform={`rotate(${deg})`}
                  />
                ))}
              </g>
            )}

            {obj.mechanicKind === 'knockback' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.42}
                  fill={obj.color}
                  fillOpacity={0.3}
                  stroke="#dbeafe"
                  strokeWidth={2.2}
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.72}
                  fill="none"
                  stroke={obj.color}
                  strokeOpacity={0.45}
                  strokeWidth={1.6}
                  strokeDasharray="5 5"
                />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <line
                      x1={0}
                      y1={-obj.radius * 0.44}
                      x2={0}
                      y2={-obj.radius * 0.82}
                      stroke={obj.color}
                      strokeWidth={2.8}
                      strokeLinecap="round"
                    />
                    <polygon
                      points={`0,${-obj.radius} -5.5,${-obj.radius * 0.76} 5.5,${-obj.radius * 0.76}`}
                      fill="#dbeafe"
                    />
                  </g>
                ))}
              </g>
            )}

            {obj.mechanicKind === 'gaze' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.14}
                  stroke={obj.color}
                  strokeWidth={2.6}
                  strokeDasharray="7 4"
                />
                {/* Menacing FF14 Look-away Eye */}
                <path
                  d={`M ${-obj.radius * 0.76} 0 Q 0 ${-obj.radius * 0.72} ${obj.radius * 0.76} 0 Q 0 ${obj.radius * 0.72} ${-obj.radius * 0.76} 0 Z`}
                  fill="#1e0a14"
                  stroke="#fca5a5"
                  strokeWidth={2.6}
                />
                <circle cx={0} cy={0} r={obj.radius * 0.28} fill={obj.color} stroke="#fef2f2" strokeWidth={1.2} />
                <ellipse cx={0} cy={0} rx={obj.radius * 0.07} ry={obj.radius * 0.24} fill="#0f172a" />
                <circle cx={-obj.radius * 0.08} cy={-obj.radius * 0.08} r={obj.radius * 0.06} fill="#ffffff" />
              </g>
            )}

            {obj.mechanicKind === 'flare' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill="url(#ff14-flare-radial)"
                  stroke={obj.color}
                  strokeWidth={2.6}
                />
                {[0, 120, 240].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <polygon
                      points={`0,${-obj.radius * 0.92} -9,${-obj.radius * 0.3} 9,${-obj.radius * 0.3}`}
                      fill="#fef08a"
                      fillOpacity={0.85}
                      stroke={obj.color}
                      strokeWidth={1.4}
                    />
                  </g>
                ))}
                <circle cx={0} cy={0} r={obj.radius * 0.22} fill="#ffffff" stroke="#fef08a" strokeWidth={2} />
              </g>
            )}

            {obj.mechanicKind === 'tankbuster' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.2}
                  stroke={obj.color}
                  strokeWidth={3.2}
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.68}
                  fill="none"
                  stroke="#fecaca"
                  strokeWidth={2}
                  strokeDasharray="10 5"
                />
                {[0, 90, 180, 270].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <polygon
                      points={`0,${-obj.radius * 0.42} -6,${-obj.radius * 1.08} 6,${-obj.radius * 1.08}`}
                      fill={obj.color}
                      stroke="#fecaca"
                      strokeWidth={1}
                    />
                  </g>
                ))}
                <circle cx={0} cy={0} r={5} fill="#fecaca" />
              </g>
            )}
          </g>
        )}

        {obj.type === 'boss' && (
          <g filter="url(#ff14-glow)">
            {/* Soft radial fill */}
            <circle cx={0} cy={0} r={obj.radius} fill="url(#ff14-boss-radial)" />
            {/* Front & Flank target arc (270 deg, leaving South 90-deg rear positional open!) */}
            <path
              d={`M ${(-obj.radius * 0.707).toFixed(1)} ${(obj.radius * 0.707).toFixed(1)} A ${obj.radius} ${obj.radius} 0 1 1 ${(obj.radius * 0.707).toFixed(1)} ${(obj.radius * 0.707).toFixed(1)}`}
              fill="none"
              stroke={obj.color}
              strokeWidth={4}
              strokeLinecap="round"
            />
            {/* Rear positional dashed indicator */}
            <path
              d={`M ${(-obj.radius * 0.707).toFixed(1)} ${(obj.radius * 0.707).toFixed(1)} A ${obj.radius} ${obj.radius} 0 0 0 ${(obj.radius * 0.707).toFixed(1)} ${(obj.radius * 0.707).toFixed(1)}`}
              fill="none"
              stroke={obj.color}
              strokeOpacity={0.35}
              strokeWidth={2}
              strokeDasharray="5 5"
            />
            {/* Side flank notches */}
            <line x1={-obj.radius - 5} y1={0} x2={-obj.radius + 7} y2={0} stroke="#fecaca" strokeWidth={2.2} />
            <line x1={obj.radius - 7} y1={0} x2={obj.radius + 5} y2={0} stroke="#fecaca" strokeWidth={2.2} />
            {/* Front facing FF14 target chevron (North) */}
            <polygon
              points={`0,${-obj.radius - 18} -13,${-obj.radius + 3} 0,${-obj.radius - 3} 13,${-obj.radius + 3}`}
              fill={obj.color}
              stroke="#fef2f2"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
            {/* Center crosshair */}
            <line x1={-8} y1={0} x2={8} y2={0} stroke={obj.color} strokeOpacity={0.45} strokeWidth={1.2} />
            <line x1={0} y1={-8} x2={0} y2={8} stroke={obj.color} strokeOpacity={0.45} strokeWidth={1.2} />
            {/* Center label */}
            <g transform={`rotate(${-obj.rotation})`}>
              <text
                x={0}
                y={0}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#fee2e2"
                stroke="#450a0a"
                strokeWidth={3}
                paintOrder="stroke"
                fontSize={Math.max(12, Math.min(18, obj.radius * 0.28))}
                fontWeight="800"
              >
                {obj.label || (obj.bossKind === 'boss' ? 'BOSS' : 'ADD')}
              </text>
            </g>
          </g>
        )}

        {obj.type === 'waymark' && (() => {
          const style = WAYMARK_STYLES[obj.waymarkType];
          const half = obj.size / 2;
          return (
            <g filter="url(#ff14-glow)">
              {style.shape === 'circle' ? (
                <>
                  <circle
                    cx={0}
                    cy={0}
                    r={half}
                    fill={style.color}
                    fillOpacity={0.2}
                    stroke={style.color}
                    strokeWidth={3.2}
                  />
                  <circle
                    cx={0}
                    cy={0}
                    r={Math.max(4, half - 4.5)}
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity={0.55}
                    strokeWidth={1.2}
                    strokeDasharray="6 3"
                  />
                </>
              ) : (
                <>
                  <rect
                    x={-half}
                    y={-half}
                    width={obj.size}
                    height={obj.size}
                    rx={4}
                    fill={style.color}
                    fillOpacity={0.2}
                    stroke={style.color}
                    strokeWidth={3.2}
                  />
                  <rect
                    x={-half + 4}
                    y={-half + 4}
                    width={Math.max(4, obj.size - 8)}
                    height={Math.max(4, obj.size - 8)}
                    rx={2}
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity={0.55}
                    strokeWidth={1.2}
                  />
                </>
              )}
              <g transform={`rotate(${-obj.rotation})`}>
                <text
                  x={0}
                  y={1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  stroke={style.color}
                  strokeWidth={4}
                  paintOrder="stroke"
                  fontSize={Math.max(15, obj.size * 0.58)}
                  fontWeight="900"
                >
                  {obj.waymarkType}
                </text>
              </g>
            </g>
          );
        })()}

        {obj.type === 'role' && (
          obj.job ? (
            <g transform={`rotate(${-obj.rotation})`}>
              {/* Official-style job icon PNG from /assets/jobs/*.png */}
              <image
                href={getJobIconUrl(obj.job)}
                x={-obj.size}
                y={-obj.size}
                width={obj.size * 2}
                height={obj.size * 2}
                preserveAspectRatio="xMidYMid meet"
              />
              {/* Optional small bottom label pill (e.g. MT, D4, PLD) */}
              {(obj.label ?? obj.roleType) !== '' && (
                <g transform={`translate(0, ${obj.size + 4})`}>
                  <rect
                    x={-Math.max(18, (obj.label ?? obj.roleType).length * 4.5 + 8)}
                    y={-8}
                    width={Math.max(36, (obj.label ?? obj.roleType).length * 9 + 16)}
                    height={16}
                    rx={8}
                    fill="#0f172a"
                    stroke={obj.color}
                    strokeWidth={1.5}
                  />
                  <text
                    x={0}
                    y={0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#f8fafc"
                    fontSize={10}
                    fontWeight="800"
                  >
                    {obj.label ?? obj.roleType}
                  </text>
                </g>
              )}
            </g>
          ) : (() => {
            const theme = getRoleTheme(obj.roleType);
            const bgGrad =
              theme === 'tank'
                ? 'url(#ff14-role-tank)'
                : theme === 'healer'
                ? 'url(#ff14-role-healer)'
                : 'url(#ff14-role-dps)';
            const s = obj.size;
            const text = obj.label || obj.roleType;
            return (
              <g transform={`rotate(${-obj.rotation})`} filter="url(#ff14-role-shadow)">
                {/* Outer dark bevel */}
                <rect
                  x={-s * 0.78}
                  y={-s * 0.78}
                  width={s * 1.56}
                  height={s * 1.56}
                  rx={s * 0.35}
                  fill="#120d08"
                />
                {/* Gold metallic frame (slimmer) + FF14 role gradient background */}
                <rect
                  x={-s * 0.73}
                  y={-s * 0.73}
                  width={s * 1.46}
                  height={s * 1.46}
                  rx={s * 0.31}
                  fill={bgGrad}
                  stroke="url(#ff14-role-frame)"
                  strokeWidth={Math.max(1.6, s * 0.1)}
                />
                {/* Inner recessed rim */}
                <rect
                  x={-s * 0.67}
                  y={-s * 0.67}
                  width={s * 1.34}
                  height={s * 1.34}
                  rx={s * 0.25}
                  fill="none"
                  stroke="#0c0906"
                  strokeOpacity={0.68}
                  strokeWidth={Math.max(0.9, s * 0.044)}
                />
                {/* Metallic gold lettering */}
                <text
                  x={0}
                  y={0.8}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="url(#ff14-role-gold-text)"
                  stroke="#1b1207"
                  strokeWidth={Math.max(1.4, s * 0.075)}
                  paintOrder="stroke"
                  fontSize={text.length > 2 ? Math.max(9.5, s * 0.48) : Math.max(11, s * 0.64)}
                  fontWeight="600"
                  letterSpacing="0.01em"
                >
                  {text}
                </text>
              </g>
            );
          })()
        )}

        {obj.type === 'marker' && (() => {
          const meta = TARGET_MARKER_MAP[obj.markerKind];
          const r = obj.size / 2;
          const isAttack = obj.markerKind.startsWith('attack');
          const isBind = obj.markerKind.startsWith('bind');
          const isIgnore = obj.markerKind.startsWith('ignore');
          return (
            <g transform={`rotate(${-obj.rotation})`} filter="url(#ff14-glow)">
              {isAttack ? (
                <>
                  {/* FF14 Attack Shield Emblem */}
                  <polygon
                    points={`0,${-r * 1.08} ${r * 0.95},${-r * 0.48} ${r * 0.8},${r * 0.62} 0,${r * 1.08} ${-r * 0.8},${r * 0.62} ${-r * 0.95},${-r * 0.48}`}
                    fill={meta.bg}
                    stroke={meta.color}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                  />
                  <text
                    x={0}
                    y={1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffff"
                    stroke="#7f1d1d"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                    fontSize={Math.max(14, obj.size * 0.56)}
                    fontWeight="900"
                  >
                    {meta.short}
                  </text>
                </>
              ) : isBind ? (
                <>
                  {/* FF14 Bind Chain Ring */}
                  <circle cx={0} cy={0} r={r} fill={meta.bg} stroke={meta.color} strokeWidth={2.6} />
                  <circle cx={0} cy={0} r={r * 0.76} fill="none" stroke="#c084fc" strokeWidth={1.6} strokeDasharray="4 3" />
                  <text
                    x={0}
                    y={1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffff"
                    fontSize={Math.max(11, obj.size * 0.44)}
                    fontWeight="900"
                  >
                    {meta.short}
                  </text>
                </>
              ) : isIgnore ? (
                <>
                  {/* FF14 Ignore Prohibited Ring */}
                  <circle cx={0} cy={0} r={r} fill={meta.bg} stroke="#f87171" strokeWidth={2.8} />
                  <line x1={-r * 0.68} y1={-r * 0.68} x2={r * 0.68} y2={r * 0.68} stroke="#f87171" strokeOpacity={0.5} strokeWidth={3} />
                  <text
                    x={0}
                    y={1}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffff"
                    stroke="#7f1d1d"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                    fontSize={Math.max(11, obj.size * 0.44)}
                    fontWeight="900"
                  >
                    {meta.short}
                  </text>
                </>
              ) : obj.markerKind === 'circle' ? (
                <circle cx={0} cy={0} r={r * 0.82} fill={meta.color} fillOpacity={0.18} stroke={meta.color} strokeWidth={4.2} />
              ) : obj.markerKind === 'cross' ? (
                <g stroke={meta.color} strokeWidth={4.8} strokeLinecap="round">
                  <line x1={-r * 0.68} y1={-r * 0.68} x2={r * 0.68} y2={r * 0.68} />
                  <line x1={r * 0.68} y1={-r * 0.68} x2={-r * 0.68} y2={r * 0.68} />
                </g>
              ) : obj.markerKind === 'triangle' ? (
                <polygon
                  points={`0,${-r * 0.88} ${r * 0.86},${r * 0.72} ${-r * 0.86},${r * 0.72}`}
                  fill={meta.color}
                  fillOpacity={0.18}
                  stroke={meta.color}
                  strokeWidth={4}
                  strokeLinejoin="round"
                />
              ) : (
                <rect
                  x={-r * 0.76}
                  y={-r * 0.76}
                  width={r * 1.52}
                  height={r * 1.52}
                  rx={3}
                  fill={meta.color}
                  fillOpacity={0.18}
                  stroke={meta.color}
                  strokeWidth={4}
                />
              )}
            </g>
          );
        })()}

        {obj.type === 'dice' && (() => {
          const st = getDiceStyle(obj.value);
          const half = obj.size / 2;
          // FF14 Limit Cut dot arrangement (1..8 glowing orbs)
          const dotRadius = Math.max(2.2, obj.size * 0.09);
          const count = obj.value;
          const topCount = Math.ceil(count / 2);
          const botCount = Math.floor(count / 2);
          const renderDotRow = (n: number, y: number) => {
            const spacing = Math.min(obj.size * 0.22, (obj.size * 0.72) / Math.max(1, n));
            const startX = -((n - 1) * spacing) / 2;
            return Array.from({ length: n }).map((_, i) => (
              <circle
                key={`${y}-${i}`}
                cx={startX + i * spacing}
                cy={y}
                r={dotRadius}
                fill="#ffffff"
                stroke={st.stroke}
                strokeWidth={0.8}
              />
            ));
          };
          return (
            <g transform={`rotate(${-obj.rotation})`} filter="url(#ff14-glow)">
              <rect
                x={-half}
                y={-half}
                width={obj.size}
                height={obj.size}
                rx={7}
                fill={st.fill}
                stroke={st.stroke}
                strokeWidth={2.5}
              />
              {/* Glowing Limit Cut dots at top */}
              {botCount === 0
                ? renderDotRow(topCount, -half * 0.42)
                : (
                  <>
                    {renderDotRow(topCount, -half * 0.56)}
                    {renderDotRow(botCount, -half * 0.24)}
                  </>
                )}
              {/* Clear number at bottom */}
              <text
                x={0}
                y={half * 0.42}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#ffffff"
                fontSize={Math.max(12, obj.size * 0.48)}
                fontWeight="900"
              >
                {obj.value}
              </text>
            </g>
          );
        })()}

        {obj.type === 'image' && (
          <g>
            <image
              href={obj.src}
              x={-obj.size / 2}
              y={-obj.size / 2}
              width={obj.size}
              height={obj.size}
              preserveAspectRatio="xMidYMid meet"
            />
            {obj.label && (
              <g transform={`rotate(${-obj.rotation}) translate(0, ${obj.size / 2 + 10})`}>
                <rect
                  x={-Math.max(20, obj.label.length * 4.5 + 8)}
                  y={-8}
                  width={Math.max(40, obj.label.length * 9 + 16)}
                  height={16}
                  rx={6}
                  fill="rgba(15, 23, 42, 0.88)"
                  stroke="rgba(148, 163, 184, 0.4)"
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#f8fafc"
                  fontSize={10}
                  fontWeight="700"
                >
                  {obj.label}
                </text>
              </g>
            )}
          </g>
        )}

        {obj.type === 'castbar' && (() => {
          const w = obj.width;
          const h = 42;
          const barW = Math.max(40, w - 24);
          const fillW = Math.max(4, barW * Math.min(1, Math.max(0, obj.progress)));
          return (
            <g transform={`rotate(${-obj.rotation})`} filter="url(#ff14-glow)">
              {/* Outer dark FF14 HUD frame */}
              <rect
                x={-w / 2}
                y={-h / 2}
                width={w}
                height={h}
                rx={7}
                fill="rgba(11, 15, 23, 0.9)"
                stroke="rgba(251, 191, 36, 0.55)"
                strokeWidth={1.6}
              />
              {/* Left diamond cast emblem */}
              <polygon
                points={`${-w / 2 + 16},${-h / 2 + 12} ${-w / 2 + 21},${-h / 2 + 17} ${-w / 2 + 16},${-h / 2 + 22} ${-w / 2 + 11},${-h / 2 + 17}`}
                fill={obj.color}
                stroke="#fef08a"
                strokeWidth={1}
              />
              {/* Skill name */}
              <text
                x={-w / 2 + 28}
                y={-h / 2 + 17}
                dominantBaseline="central"
                fill="#fef9c3"
                fontSize={12.5}
                fontWeight="800"
              >
                {obj.skillName}
              </text>
              {/* Progress bar track */}
              <rect
                x={-barW / 2}
                y={h / 2 - 13}
                width={barW}
                height={7}
                rx={3.5}
                fill="#1e293b"
                stroke="rgba(148, 163, 184, 0.35)"
                strokeWidth={1}
              />
              {/* Progress bar fill */}
              <rect
                x={-barW / 2}
                y={h / 2 - 13}
                width={fillW}
                height={7}
                rx={3.5}
                fill={obj.color}
              />
              {/* Bright leading edge */}
              <rect
                x={-barW / 2 + fillW - 3}
                y={h / 2 - 14}
                width={4}
                height={9}
                rx={2}
                fill="#ffffff"
              />
            </g>
          );
        })()}

        {obj.type === 'debuff' && (() => {
          const meta = DEBUFF_MAP[obj.debuffKind];
          const s = obj.size;
          const hw = s * 0.48;
          const hh = s * 0.54;
          // FF14 iconic downward-pointing debuff frame
          const framePath = `M ${-hw} ${-hh} L ${hw} ${-hh} L ${hw} ${hh * 0.48} L 0 ${hh} L ${-hw} ${hh * 0.48} Z`;
          return (
            <g transform={`rotate(${-obj.rotation})`} filter="url(#ff14-glow)">
              <path
                d={framePath}
                fill={meta.bg}
                stroke={meta.border}
                strokeWidth={2.2}
                strokeLinejoin="round"
              />
              <text
                x={0}
                y={-hh * 0.08}
                textAnchor="middle"
                dominantBaseline="central"
                fill={meta.fg}
                fontSize={Math.max(12, s * 0.48)}
                fontWeight="900"
              >
                {meta.short}
              </text>
              {obj.timerText && (
                <text
                  x={0}
                  y={hh + 8}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth={3.2}
                  paintOrder="stroke"
                  fontSize={Math.max(10, s * 0.36)}
                  fontWeight="900"
                >
                  {obj.timerText}
                </text>
              )}
            </g>
          );
        })()}

        {obj.type === 'pen' && (
          <g>
            {/* Invisible thicker hitbox for easy clicking */}
            <polyline
              points={obj.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="transparent"
              strokeWidth={Math.max(18, obj.strokeWidth + 14)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={obj.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={obj.color}
              strokeWidth={obj.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {obj.type === 'text' && (
          <g>
            <rect
              x={-Math.max(48, obj.text.length * obj.fontSize * 0.52) / 2 - 10}
              y={-obj.fontSize * 0.85}
              width={Math.max(48, obj.text.length * obj.fontSize * 0.52) + 20}
              height={obj.fontSize * 1.7}
              rx={6}
              fill={obj.bgColor}
              stroke="rgba(148, 163, 184, 0.35)"
              strokeWidth={1.2}
            />
            <text
              x={0}
              y={1}
              textAnchor="middle"
              dominantBaseline="central"
              fill={obj.color}
              fontSize={obj.fontSize}
              fontWeight="600"
            >
              {obj.text}
            </text>
          </g>
        )}

        {/* Selection indicator + Rotate Handle */}
        {isSelected && (
          <g data-export-ignore="true">
            <circle
              cx={0}
              cy={0}
              r={6}
              fill="#38bdf8"
              stroke="#0f172a"
              strokeWidth={2}
              pointerEvents="none"
            />
            {isSingleSelected && obj.type !== 'role' && obj.type !== 'waymark' && !obj.locked && (
              <>
                <line
                  x1={0}
                  y1={0}
                  x2={0}
                  y2={-getRotateHandleDistance(obj)}
                  stroke="#38bdf8"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  pointerEvents="none"
                />
                <circle
                  cx={0}
                  cy={-getRotateHandleDistance(obj)}
                  r={7}
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  className="cursor-grab"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    hasMovedRef.current = false;
                    setDragState({
                      kind: 'rotate',
                      id: obj.id,
                      centerX: obj.x,
                      centerY: obj.y,
                    });
                  }}
                />
              </>
            )}
          </g>
        )}
      </g>
    );
  };

  // Render AoEs below bosses/waymarks/roles/arrows/text for clean FF14 visual layering
  const layerOrder: Record<BoardObject['type'], number> = {
    aoe_safe: 0.5,
    aoe_donut: 1,
    aoe_circle: 2,
    aoe_cone: 3,
    aoe_line: 4,
    aoe_cross: 4.5,
    mechanic: 5,
    waymark: 6,
    boss: 7,
    arrow: 8,
    image: 8.5,
    role: 9,
    marker: 9.5,
    dice: 9.6,
    debuff: 9.7,
    pen: 9.8,
    castbar: 9.9,
    text: 10,
  };
  const sortedObjects = [...objects]
    .filter((o) => !o.hidden)
    .sort((a, b) => layerOrder[a.type] - layerOrder[b.type]);

  const activePeers = peers.filter((p) => p.slideId === activeSlideId && p.cursor);

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-auto bg-[#0b0f17] p-6 select-none"
      style={{
        backgroundImage:
          'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className={`h-full max-h-[780px] w-full max-w-[780px] rounded-2xl bg-[#0e1420]/90 shadow-[0_20px_60px_rgba(0,0,0,0.65)] ring-1 ring-slate-800/90 transition-transform duration-150 ${
          activeTool === 'pen' || activeTool === 'line' || activeTool === 'laser'
            ? 'cursor-crosshair'
            : activeTool === 'text'
            ? 'cursor-text'
            : ''
        }`}
        onPointerDown={handlePointerDownCanvas}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          onCursorMove(undefined);
          handlePointerUp();
        }}
      >
        <defs>
          <clipPath id="arena-clip">
            {arena.shape === 'circle' ? (
              <circle cx={CANVAS_CENTER} cy={CANVAS_CENTER} r={arenaHalf} />
            ) : (
              <rect x={arenaMin} y={arenaMin} width={arena.size} height={arena.size} rx={8} />
            )}
          </clipPath>

          {/* FF14 subtle neon glow filter */}
          <filter id="ff14-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="2.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* FF14 AoE outer-bright rim gradient */}
          <radialGradient id="ff14-aoe-rim" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.06" />
            <stop offset="72%" stopColor="#f97316" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0.58" />
          </radialGradient>

          {/* Proximity purple glow */}
          <radialGradient id="ff14-prox-radial" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="30%" stopColor="#d8b4fe" stopOpacity="0.52" />
            <stop offset="75%" stopColor="#9333ea" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#7e22ce" stopOpacity="0.06" />
          </radialGradient>

          {/* Flare fiery glow */}
          <radialGradient id="ff14-flare-radial" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.65" />
            <stop offset="45%" stopColor="#f97316" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0.08" />
          </radialGradient>

          {/* Safe zone green glow */}
          <radialGradient id="ff14-safe-radial" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4ade80" stopOpacity="0.34" />
            <stop offset="75%" stopColor="#22c55e" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#16a34a" stopOpacity="0.06" />
          </radialGradient>

          {/* Boss target radial */}
          <radialGradient id="ff14-boss-radial" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.28" />
            <stop offset="75%" stopColor="#ef4444" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0.04" />
          </radialGradient>

          {/* FF14 Role Icon gradients & shadow (matching ffxiv-ttrpg-icons-pack gold bevel style) */}
          <filter id="ff14-role-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1.8" stdDeviation="1.6" floodColor="#000000" floodOpacity="0.65" />
          </filter>
          <linearGradient id="ff14-role-frame" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f7e3b0" />
            <stop offset="35%" stopColor="#c59c57" />
            <stop offset="75%" stopColor="#8b6731" />
            <stop offset="100%" stopColor="#e3c47d" />
          </linearGradient>
          <linearGradient id="ff14-role-gold-text" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fff7d6" />
            <stop offset="48%" stopColor="#eec16b" />
            <stop offset="100%" stopColor="#a77226" />
          </linearGradient>
          <linearGradient id="ff14-role-tank" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#2d418c" />
            <stop offset="100%" stopColor="#17224d" />
          </linearGradient>
          <linearGradient id="ff14-role-healer" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3a6c30" />
            <stop offset="100%" stopColor="#1c3817" />
          </linearGradient>
          <linearGradient id="ff14-role-dps" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6e3232" />
            <stop offset="100%" stopColor="#361717" />
          </linearGradient>
        </defs>

        {/* Arena Base */}
        {arena.shape === 'circle' ? (
          <circle
            cx={CANVAS_CENTER}
            cy={CANVAS_CENTER}
            r={arenaHalf}
            fill={arena.backgroundColor}
            stroke="#475569"
            strokeWidth={3}
          />
        ) : (
          <rect
            x={arenaMin}
            y={arenaMin}
            width={arena.size}
            height={arena.size}
            rx={8}
            fill={arena.backgroundColor}
            stroke="#475569"
            strokeWidth={3}
          />
        )}

        {/* Optional Background Image */}
        {arena.backgroundImage && (
          <image
            href={arena.backgroundImage}
            x={arenaMin}
            y={arenaMin}
            width={arena.size}
            height={arena.size}
            preserveAspectRatio="xMidYMid slice"
            opacity={arena.backgroundOpacity}
            clipPath="url(#arena-clip)"
            pointerEvents="none"
          />
        )}

        {/* Grid & Cardinals */}
        {renderGrid()}
        {renderCardinals()}

        {/* Objects */}
        {sortedObjects.map(renderObject)}

        {/* Content & Phase Header Overlay (included in PNG/Clipboard export) */}
        <g pointerEvents="none" transform="translate(16, 16)">
          {(() => {
            const catColors: Record<ContentCategory, { bg: string; stroke: string; text: string }> = {
              零式: { bg: '#312e81', stroke: '#6366f1', text: '#c7d2fe' },
              絶: { bg: '#78350f', stroke: '#f59e0b', text: '#fde68a' },
              極: { bg: '#0c4a6e', stroke: '#38bdf8', text: '#bae6fd' },
              その他: { bg: '#334155', stroke: '#64748b', text: '#e2e8f0' },
            };
            const cc = catColors[contentCategory] ?? catColors['零式'];
            const safeContent = contentName || 'コンテンツ';
            const safePhase = phaseTitle || 'Phase 1';
            const estWidth = Math.max(
              150,
              Math.min(
                360,
                Math.max(safeContent.length * 13 + 56, safePhase.length * 12 + 28)
              )
            );
            return (
              <g>
                <rect
                  x={0}
                  y={0}
                  width={estWidth}
                  height={52}
                  rx={10}
                  fill="rgba(11, 15, 23, 0.84)"
                  stroke="rgba(148, 163, 184, 0.28)"
                  strokeWidth={1.2}
                />
                {/* Category pill */}
                <rect
                  x={10}
                  y={9}
                  width={34}
                  height={16}
                  rx={4}
                  fill={cc.bg}
                  stroke={cc.stroke}
                  strokeWidth={1}
                />
                <text
                  x={27}
                  y={17.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={cc.text}
                  fontSize="9.5"
                  fontWeight="800"
                >
                  {contentCategory}
                </text>
                {/* Content Name */}
                <text
                  x={52}
                  y={17.5}
                  dominantBaseline="central"
                  fill="#cbd5e1"
                  fontSize="12"
                  fontWeight="700"
                >
                  {safeContent}
                </text>
                {/* Phase Name */}
                <text
                  x={12}
                  y={38.5}
                  dominantBaseline="central"
                  fill="#f8fafc"
                  fontSize="13.5"
                  fontWeight="800"
                >
                  {safePhase}
                </text>
              </g>
            );
          })()}
        </g>

        {/* Live Draft Drawing Previews (Pen / Line / Laser / Marquee) */}
        <g data-export-ignore="true" pointerEvents="none">
          {dragState?.kind === 'marquee' && (
            <rect
              x={Math.min(dragState.startX, dragState.currX)}
              y={Math.min(dragState.startY, dragState.currY)}
              width={Math.abs(dragState.currX - dragState.startX)}
              height={Math.abs(dragState.currY - dragState.startY)}
              fill="rgba(99, 102, 241, 0.14)"
              stroke="#818cf8"
              strokeWidth={1.5}
              strokeDasharray="5 3"
              rx={2}
            />
          )}
          {draftPen && draftPen.length > 1 && (
            <polyline
              points={draftPen.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={penColor}
              strokeWidth={penWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.9}
            />
          )}
          {draftLine && (
            <line
              x1={draftLine.x1}
              y1={draftLine.y1}
              x2={draftLine.x2}
              y2={draftLine.y2}
              stroke={lineToolStyle === 'tether' ? '#c084fc' : '#38bdf8'}
              strokeWidth={lineToolStyle === 'tether' ? 5 : 4}
              strokeLinecap="round"
              strokeDasharray="6 4"
            />
          )}

          {/* Realtime Laser Pointer Strokes (fade out smoothly over 2.2s) */}
          {laserStrokes
            .filter((s) => s.slideId === activeSlideId)
            .map((stroke) => {
              const age = Math.max(0, nowMs - stroke.createdAt);
              const opacity = Math.max(0, 1 - age / 2200);
              if (opacity <= 0.01 || stroke.points.length === 0) return null;
              const ptsStr = stroke.points.map((p) => `${p.x},${p.y}`).join(' ');
              const tip = stroke.points[stroke.points.length - 1];
              return (
                <g key={stroke.id} opacity={opacity} filter="url(#ff14-glow)">
                  {stroke.points.length > 1 && (
                    <>
                      <polyline
                        points={ptsStr}
                        fill="none"
                        stroke={stroke.color}
                        strokeOpacity={0.42}
                        strokeWidth={12}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <polyline
                        points={ptsStr}
                        fill="none"
                        stroke={stroke.color}
                        strokeWidth={5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <polyline
                        points={ptsStr}
                        fill="none"
                        stroke="#ffffff"
                        strokeOpacity={0.9}
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  )}
                  <circle cx={tip.x} cy={tip.y} r={8} fill={stroke.color} fillOpacity={0.45} />
                  <circle cx={tip.x} cy={tip.y} r={4} fill="#ffffff" stroke={stroke.color} strokeWidth={1.8} />
                </g>
              );
            })}
        </g>

        {/* Remote Peer Cursors */}
        <g data-export-ignore="true" pointerEvents="none">
          {activePeers.map((peer) => {
            if (!peer.cursor) return null;
            return (
              <g
                key={peer.clientId}
                transform={`translate(${peer.cursor.x}, ${peer.cursor.y})`}
              >
                <polygon
                  points="0,0 0,16 4.5,12 9,19 11.5,17.5 7,10.5 13,10.5"
                  fill={peer.color}
                  stroke="#0f172a"
                  strokeWidth={1.2}
                />
                <rect
                  x={12}
                  y={14}
                  width={Math.max(48, peer.name.length * 8.5 + 12)}
                  height={20}
                  rx={4}
                  fill={peer.color}
                />
                <text
                  x={18}
                  y={24.5}
                  dominantBaseline="central"
                  fill="#0f172a"
                  fontSize="11"
                  fontWeight="700"
                >
                  {peer.name}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
