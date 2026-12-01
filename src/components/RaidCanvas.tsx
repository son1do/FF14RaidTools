import React, { useRef, useState } from 'react';
import {
  ArenaConfig,
  ArrowObject,
  BoardObject,
  CANVAS_CENTER,
  CANVAS_SIZE,
  PeerPresence,
  WAYMARK_STYLES,
} from '../types/raid';

interface RaidCanvasProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  arena: ArenaConfig;
  objects: BoardObject[];
  selectedId: string | null;
  snapToGrid: boolean;
  peers: PeerPresence[];
  activeSlideId: string;
  onSelect: (id: string | null) => void;
  onUpdateObject: (id: string, patch: Partial<BoardObject>, commit?: boolean) => void;
  onCursorMove: (cursor?: { x: number; y: number }) => void;
}

type DragState =
  | {
      kind: 'move';
      id: string;
      startMouseX: number;
      startMouseY: number;
      origX: number;
      origY: number;
      origEndX?: number;
      origEndY?: number;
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
    case 'aoe_circle':
      return obj.radius + 26;
    case 'aoe_donut':
      return obj.outerRadius + 26;
    case 'mechanic':
      return obj.radius + 26;
    case 'role':
      return obj.size + 26;
    case 'waymark':
      return obj.size + 24;
    default:
      return 48;
  }
}

export const RaidCanvas: React.FC<RaidCanvasProps> = ({
  svgRef,
  arena,
  objects,
  selectedId,
  snapToGrid,
  peers,
  activeSlideId,
  onSelect,
  onUpdateObject,
  onCursorMove,
}) => {
  const [dragState, setDragState] = useState<DragState | null>(null);
  const hasMovedRef = useRef(false);

  const getSvgCoords = (e: React.PointerEvent<SVGElement>): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: CANVAS_CENTER, y: CANVAS_CENTER };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    return { x, y };
  };

  const handlePointerDownObject = (e: React.PointerEvent<SVGGElement>, obj: BoardObject) => {
    e.stopPropagation();
    onSelect(obj.id);
    if (obj.locked) return;
    const pt = getSvgCoords(e);
    hasMovedRef.current = false;
    (e.currentTarget as SVGGElement).setPointerCapture(e.pointerId);

    setDragState({
      kind: 'move',
      id: obj.id,
      startMouseX: pt.x,
      startMouseY: pt.y,
      origX: obj.x,
      origY: obj.y,
      origEndX: obj.type === 'arrow' ? obj.endX : undefined,
      origEndY: obj.type === 'arrow' ? obj.endY : undefined,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getSvgCoords(e);
    onCursorMove({ x: Math.round(pt.x), y: Math.round(pt.y) });

    if (!dragState) return;
    hasMovedRef.current = true;

    if (dragState.kind === 'move') {
      const dx = pt.x - dragState.startMouseX;
      const dy = pt.y - dragState.startMouseY;
      const newX = snap(dragState.origX + dx, snapToGrid);
      const newY = snap(dragState.origY + dy, snapToGrid);

      if (dragState.origEndX !== undefined && dragState.origEndY !== undefined) {
        const appliedDx = newX - dragState.origX;
        const appliedDy = newY - dragState.origY;
        onUpdateObject(
          dragState.id,
          {
            x: newX,
            y: newY,
            endX: dragState.origEndX + appliedDx,
            endY: dragState.origEndY + appliedDy,
          } as Partial<ArrowObject>,
          false
        );
      } else {
        onUpdateObject(dragState.id, { x: newX, y: newY }, false);
      }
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
    if (dragState && hasMovedRef.current) {
      const target = objects.find((o) => o.id === dragState.id);
      if (target) {
        onUpdateObject(target.id, {}, true);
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
    const isSelected = obj.id === selectedId;

    if (obj.type === 'arrow') {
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
          <line
            x1={obj.x}
            y1={obj.y}
            x2={baseX}
            y2={baseY}
            stroke={obj.color}
            strokeWidth={obj.strokeWidth}
            strokeLinecap="round"
            strokeDasharray={obj.dashed ? '10 8' : undefined}
          />
          <polygon points={`${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`} fill={obj.color} />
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
          <>
            <circle
              cx={0}
              cy={0}
              r={obj.radius}
              fill={obj.color}
              fillOpacity={0.42}
              stroke={obj.color}
              strokeWidth={2.5}
            />
            <circle
              cx={0}
              cy={0}
              r={Math.max(4, obj.radius - 6)}
              fill="none"
              stroke="#fef08a"
              strokeOpacity={0.45}
              strokeWidth={1.2}
            />
          </>
        )}

        {obj.type === 'aoe_donut' && (
          <>
            <path
              d={describeDonutPath(obj.outerRadius, obj.innerRadius)}
              fill={obj.color}
              fillOpacity={0.42}
              fillRule="evenodd"
              stroke={obj.color}
              strokeWidth={2.5}
            />
            <circle
              cx={0}
              cy={0}
              r={obj.innerRadius}
              fill="none"
              stroke="#fef08a"
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
          </>
        )}

        {obj.type === 'aoe_cone' && (
          <path
            d={describeConePath(obj.radius, obj.angle)}
            fill={obj.color}
            fillOpacity={0.44}
            stroke={obj.color}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
        )}

        {obj.type === 'aoe_line' && (
          <rect
            x={-obj.width / 2}
            y={-obj.length}
            width={obj.width}
            height={obj.length}
            fill={obj.color}
            fillOpacity={0.42}
            stroke={obj.color}
            strokeWidth={2.5}
            rx={3}
          />
        )}

        {obj.type === 'mechanic' && (
          <>
            {obj.mechanicKind === 'stack' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.18}
                  stroke={obj.color}
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                />
                {[0, 90, 180, 270].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <polygon
                      points={`0,${-obj.radius * 0.35} -9,${-obj.radius * 0.85} 9,${-obj.radius * 0.85}`}
                      fill={obj.color}
                    />
                  </g>
                ))}
                <circle cx={0} cy={0} r={8} fill={obj.color} />
              </g>
            )}

            {obj.mechanicKind === 'proximity' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.15}
                  stroke={obj.color}
                  strokeWidth={2}
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.65}
                  fill={obj.color}
                  fillOpacity={0.22}
                  stroke={obj.color}
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.32}
                  fill={obj.color}
                  fillOpacity={0.45}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              </g>
            )}

            {obj.mechanicKind === 'spread' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius}
                  fill={obj.color}
                  fillOpacity={0.16}
                  stroke={obj.color}
                  strokeWidth={2.2}
                  strokeDasharray="7 5"
                />
                {[45, 135, 225, 315].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <polygon
                      points={`0,${-obj.radius * 0.92} -6,${-obj.radius * 0.62} 6,${-obj.radius * 0.62}`}
                      fill={obj.color}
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
                  fillOpacity={0.25}
                  stroke={obj.color}
                  strokeWidth={3}
                />
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.55}
                  fill="none"
                  stroke="#fef08a"
                  strokeWidth={2}
                />
                <line
                  x1={0}
                  y1={-obj.radius * 0.7}
                  x2={0}
                  y2={obj.radius * 0.7}
                  stroke="#fef08a"
                  strokeWidth={2}
                />
                <line
                  x1={-obj.radius * 0.7}
                  y1={0}
                  x2={obj.radius * 0.7}
                  y2={0}
                  stroke="#fef08a"
                  strokeWidth={2}
                />
              </g>
            )}

            {obj.mechanicKind === 'knockback' && (
              <g>
                <circle
                  cx={0}
                  cy={0}
                  r={obj.radius * 0.45}
                  fill={obj.color}
                  fillOpacity={0.25}
                  stroke={obj.color}
                  strokeWidth={2}
                />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <g key={deg} transform={`rotate(${deg})`}>
                    <line
                      x1={0}
                      y1={-obj.radius * 0.48}
                      x2={0}
                      y2={-obj.radius * 0.85}
                      stroke={obj.color}
                      strokeWidth={2.5}
                    />
                    <polygon
                      points={`0,${-obj.radius} -5,${-obj.radius * 0.78} 5,${-obj.radius * 0.78}`}
                      fill={obj.color}
                    />
                  </g>
                ))}
              </g>
            )}
          </>
        )}

        {obj.type === 'boss' && (
          <g>
            {/* Target Ring */}
            <circle
              cx={0}
              cy={0}
              r={obj.radius}
              fill={obj.color}
              fillOpacity={0.18}
              stroke={obj.color}
              strokeWidth={3}
            />
            {/* Rear positional indicator (South 90-deg arc dashed) */}
            <path
              d={`M ${(-obj.radius * 0.707).toFixed(1)} ${(obj.radius * 0.707).toFixed(1)} A ${obj.radius} ${obj.radius} 0 0 0 ${(obj.radius * 0.707).toFixed(1)} ${(obj.radius * 0.707).toFixed(1)}`}
              fill="none"
              stroke="#0f172a"
              strokeWidth={4}
              strokeDasharray="6 6"
            />
            {/* Front facing arrow (North) */}
            <polygon
              points={`0,${-obj.radius - 14} -11,${-obj.radius + 3} 11,${-obj.radius + 3}`}
              fill={obj.color}
              stroke="#fef2f2"
              strokeWidth={1.2}
            />
            {/* Center label */}
            <g transform={`rotate(${-obj.rotation})`}>
              <text
                x={0}
                y={0}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#fecaca"
                fontSize={Math.max(12, Math.min(18, obj.radius * 0.28))}
                fontWeight="700"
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
            <g>
              {style.shape === 'circle' ? (
                <circle
                  cx={0}
                  cy={0}
                  r={half}
                  fill={style.color}
                  fillOpacity={0.22}
                  stroke={style.color}
                  strokeWidth={3}
                />
              ) : (
                <rect
                  x={-half}
                  y={-half}
                  width={obj.size}
                  height={obj.size}
                  rx={4}
                  fill={style.color}
                  fillOpacity={0.22}
                  stroke={style.color}
                  strokeWidth={3}
                />
              )}
              <g transform={`rotate(${-obj.rotation})`}>
                <text
                  x={0}
                  y={1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth={3}
                  paintOrder="stroke"
                  fontSize={Math.max(14, obj.size * 0.56)}
                  fontWeight="800"
                >
                  {obj.waymarkType}
                </text>
              </g>
            </g>
          );
        })()}

        {obj.type === 'role' && (
          <g>
            <circle
              cx={0}
              cy={0}
              r={obj.size}
              fill={obj.color}
              stroke="#f8fafc"
              strokeWidth={2.5}
            />
            <g transform={`rotate(${-obj.rotation})`}>
              <text
                x={0}
                y={1}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#ffffff"
                fontSize={Math.max(11, obj.size * 0.58)}
                fontWeight="800"
              >
                {obj.label || obj.roleType}
              </text>
            </g>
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
            {obj.type !== 'role' && obj.type !== 'waymark' && !obj.locked && (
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
    aoe_donut: 1,
    aoe_circle: 2,
    aoe_cone: 3,
    aoe_line: 4,
    mechanic: 5,
    waymark: 6,
    boss: 7,
    arrow: 8,
    role: 9,
    text: 10,
  };
  const sortedObjects = [...objects].sort((a, b) => layerOrder[a.type] - layerOrder[b.type]);

  const activePeers = peers.filter((p) => p.slideId === activeSlideId && p.cursor);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-slate-950 p-3 select-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
        className="h-full max-h-[820px] w-full max-w-[820px] rounded-xl bg-slate-900/60 shadow-2xl ring-1 ring-slate-800"
        onPointerDown={() => onSelect(null)}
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
