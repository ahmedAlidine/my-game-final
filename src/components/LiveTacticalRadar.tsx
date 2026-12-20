import React, { useMemo, useRef, useState } from 'react';
import { getLiveClientToLogical } from '../utils/landscapeOrientation';
import { LocateFixed, Maximize2, Minus, Plus, Trophy, X } from 'lucide-react';
import {
  CapturePointsMap,
  SpottedEnemyBlip,
  SyncedPlayerState,
  TeamId,
} from '../types/controls';
import {
  TACTICAL_BRIDGE_HALF_LENGTH,
  TACTICAL_BRIDGE_HALF_WIDTH,
  TACTICAL_GRID_ALLEY_CENTERS_X,
  TACTICAL_GRID_ALLEY_CENTERS_Z,
  TACTICAL_GRID_COMPOUNDS,
  TACTICAL_MAIN_EW_AVENUES_Z,
  TACTICAL_MAIN_ROAD_HALF_WIDTH,
  TACTICAL_MAP_NODES,
  TACTICAL_MOSQUE_POS,
  TACTICAL_NORTH_BASE_COMPOUND,
  TACTICAL_RIVER_HALF_WIDTH,
  TACTICAL_RIVER_WATER_HALF,
  TACTICAL_SOUTHERN_BASE,
  TACTICAL_WATER_TOWER_POS,
  getTacticalSCurveRoadX,
  worldToMapPercent,
  worldYawToMapDeg,
} from '../multiplayer/tacticalMap';
import { makeMultiTouchTapProps } from '../utils/multiTouch';

interface LiveTacticalRadarProps {
  mode: 'mp' | 'solo';
  localPos: { x: number; z: number; yaw: number };
  localPlayerId: string;
  localPlayerName: string;
  myTeam: TeamId;
  capturePoints: CapturePointsMap;
  allPlayers: Record<string, SyncedPlayerState>;
  expanded: boolean;
  onToggleExpanded: (open: boolean) => void;
  onOpenScoreboard?: () => void;
  ac130Active?: boolean;
  spottedEnemies?: SpottedEnemyBlip[];
}

const COMPACT_RADAR_RANGE_M = 120;
const COMPACT_RADAR_MAX_R_PCT = 44;

function toSvgCoord(worldVal: number): number {
  return worldVal + 500;
}

/**
 * 2D Rotation Matrix around player heading theta (Three.js yaw):
 *   x' = dx * cos(theta) - dz * sin(theta)
 *   y' = dx * sin(theta) + dz * cos(theta)
 */
export function projectEntityToRotatingRadar(
  dx: number,
  dz: number,
  playerYawRad: number,
  rangeM: number = COMPACT_RADAR_RANGE_M,
  maxRadiusPct: number = COMPACT_RADAR_MAX_R_PCT
): { uPct: number; vPct: number; clamped: boolean } {
  const c = Math.cos(playerYawRad);
  const s = Math.sin(playerYawRad);
  const rx = dx * c - dz * s;
  const ry = dx * s + dz * c;
  const dist = Math.hypot(rx, ry);
  const clamped = dist > rangeM;
  const scale = clamped && dist > 1e-5 ? maxRadiusPct / dist : maxRadiusPct / rangeM;
  return {
    uPct: 50 + rx * scale,
    vPct: 50 + ry * scale,
    clamped,
  };
}

function projectEntityToCenteredRadar(
  dx: number,
  dz: number,
  rangeM: number = COMPACT_RADAR_RANGE_M,
  maxRadiusPct: number = 43.5
): { uPct: number; vPct: number; clamped: boolean } {
  const dist = Math.hypot(dx, dz);
  const rawScale = 50 / rangeM;
  const maxWorldBeforeClamp = (maxRadiusPct / 50) * rangeM;
  const clamped = dist > maxWorldBeforeClamp;
  const scale = clamped && dist > 1e-5 ? maxRadiusPct / dist : rawScale;
  return {
    uPct: 50 + dx * scale,
    vPct: 50 + dz * scale,
    clamped,
  };
}

const BattlefieldSvgLayer = React.memo(
  ({
    idPrefix,
    variant = 'opaque',
  }: {
    idPrefix: string;
    variant?: 'opaque' | 'transparent';
  }) => {
    const isTransparent = variant === 'transparent';
    const sCurvePathD = useMemo(() => {
      const pts: string[] = [];
      for (let wz = -350; wz <= 350; wz += 10) {
        pts.push(`${toSvgCoord(getTacticalSCurveRoadX(wz))},${toSvgCoord(wz)}`);
      }
      return `M ${pts.join(' L ')}`;
    }, []);

    const gradId = `${idPrefix}-desert-grad`;
    const gridId = `${idPrefix}-tac-grid`;

    return (
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          {!isTransparent && (
            <radialGradient id={gradId} cx="50%" cy="50%" r="72%">
              <stop offset="0%" stopColor="#9d8b6b" />
              <stop offset="60%" stopColor="#7a6b50" />
              <stop offset="100%" stopColor="#524633" />
            </radialGradient>
          )}
          <pattern id={gridId} width="125" height="125" patternUnits="userSpaceOnUse">
            <path
              d="M 125 0 L 0 0 0 125"
              fill="none"
              stroke={isTransparent ? 'rgba(148,163,184,0.16)' : 'rgba(242,244,240,0.14)'}
              strokeWidth="1.2"
            />
          </pattern>
        </defs>

        {!isTransparent && (
          <rect x="0" y="0" width="1000" height="1000" fill={`url(#${gradId})`} />
        )}

        <rect
          x={toSvgCoord(-164)}
          y={toSvgCoord(-160)}
          width="328"
          height="126"
          fill={isTransparent ? 'rgba(51, 65, 85, 0.22)' : '#8f7e61'}
          stroke={isTransparent ? 'rgba(148, 163, 184, 0.35)' : '#6b5e47'}
          strokeWidth="1.5"
          rx="2"
        />
        <rect
          x={toSvgCoord(-164)}
          y={toSvgCoord(34)}
          width="328"
          height="126"
          fill={isTransparent ? 'rgba(51, 65, 85, 0.22)' : '#8f7e61'}
          stroke={isTransparent ? 'rgba(148, 163, 184, 0.35)' : '#6b5e47'}
          strokeWidth="1.5"
          rx="2"
        />
        {TACTICAL_GRID_ALLEY_CENTERS_X.map((ax) => (
          <React.Fragment key={`ax_${ax}`}>
            <rect
              x={toSvgCoord(ax - 3.5)}
              y={toSvgCoord(-158)}
              width="7"
              height="124"
              fill={isTransparent ? 'rgba(148, 163, 184, 0.16)' : '#9a8869'}
            />
            <rect
              x={toSvgCoord(ax - 3.5)}
              y={toSvgCoord(34)}
              width="7"
              height="124"
              fill={isTransparent ? 'rgba(148, 163, 184, 0.16)' : '#9a8869'}
            />
          </React.Fragment>
        ))}
        {TACTICAL_GRID_ALLEY_CENTERS_Z.map((az) => (
          <rect
            key={`az_${az}`}
            x={toSvgCoord(-162)}
            y={toSvgCoord(az - 3.5)}
            width="324"
            height="7"
            fill={isTransparent ? 'rgba(148, 163, 184, 0.16)' : '#9a8869'}
          />
        ))}

        {TACTICAL_MAIN_EW_AVENUES_Z.map((ez) => {
          const w = Math.abs(Math.abs(ez) - 29.5) < 1 ? 11 : 7;
          return (
            <rect
              key={`ew_${ez}`}
              x={toSvgCoord(-172)}
              y={toSvgCoord(ez - w / 2)}
              width="344"
              height={w}
              fill={isTransparent ? 'rgba(148, 163, 184, 0.3)' : '#5C5852'}
            />
          );
        })}

        {/* River channel along Z = 0 */}
        <rect
          x="0"
          y={toSvgCoord(-TACTICAL_RIVER_HALF_WIDTH)}
          width="1000"
          height={TACTICAL_RIVER_HALF_WIDTH * 2}
          fill={isTransparent ? 'rgba(100, 116, 139, 0.28)' : '#7A6A53'}
        />
        <rect
          x="0"
          y={toSvgCoord(-TACTICAL_RIVER_WATER_HALF)}
          width="1000"
          height={TACTICAL_RIVER_WATER_HALF * 2}
          fill={isTransparent ? 'rgba(56, 189, 248, 0.5)' : '#2B4C59'}
        />

        <path
          d={sCurvePathD}
          fill="none"
          stroke={isTransparent ? 'rgba(148, 163, 184, 0.26)' : '#8A7F70'}
          strokeWidth={(TACTICAL_MAIN_ROAD_HALF_WIDTH + 2.5) * 2}
        />
        <path
          d={sCurvePathD}
          fill="none"
          stroke={isTransparent ? 'rgba(100, 116, 139, 0.36)' : '#5C5852'}
          strokeWidth={TACTICAL_MAIN_ROAD_HALF_WIDTH * 2}
        />

        {/* Arched Central Bridge at (X=0, Z=0) */}
        <rect
          x={toSvgCoord(-TACTICAL_BRIDGE_HALF_WIDTH)}
          y={toSvgCoord(-TACTICAL_BRIDGE_HALF_LENGTH)}
          width={TACTICAL_BRIDGE_HALF_WIDTH * 2}
          height={TACTICAL_BRIDGE_HALF_LENGTH * 2}
          fill={isTransparent ? 'rgba(226, 232, 240, 0.72)' : '#54504A'}
          stroke={isTransparent ? '#ffffff' : '#9E988E'}
          strokeWidth={isTransparent ? '2.4' : '2.2'}
          rx="1.5"
        />
        <path
          d={`M ${toSvgCoord(-TACTICAL_BRIDGE_HALF_WIDTH - 2.2)} ${toSvgCoord(-14)} Q ${toSvgCoord(-TACTICAL_BRIDGE_HALF_WIDTH - 5.5)} ${toSvgCoord(0)} ${toSvgCoord(-TACTICAL_BRIDGE_HALF_WIDTH - 2.2)} ${toSvgCoord(14)}`}
          fill="none"
          stroke={isTransparent ? '#e2e8f0' : '#b8b1a5'}
          strokeWidth="2.2"
        />
        <path
          d={`M ${toSvgCoord(TACTICAL_BRIDGE_HALF_WIDTH + 2.2)} ${toSvgCoord(-14)} Q ${toSvgCoord(TACTICAL_BRIDGE_HALF_WIDTH + 5.5)} ${toSvgCoord(0)} ${toSvgCoord(TACTICAL_BRIDGE_HALF_WIDTH + 2.2)} ${toSvgCoord(14)}`}
          fill="none"
          stroke={isTransparent ? '#e2e8f0' : '#b8b1a5'}
          strokeWidth="2.2"
        />
        <line
          x1={toSvgCoord(0)}
          y1={toSvgCoord(-TACTICAL_BRIDGE_HALF_LENGTH + 2)}
          x2={toSvgCoord(0)}
          y2={toSvgCoord(TACTICAL_BRIDGE_HALF_LENGTH - 2)}
          stroke={isTransparent ? '#fbbf24' : '#C29B48'}
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        <g>
          <rect
            x={toSvgCoord(TACTICAL_SOUTHERN_BASE.minX)}
            y={toSvgCoord(TACTICAL_SOUTHERN_BASE.minZ)}
            width={TACTICAL_SOUTHERN_BASE.maxX - TACTICAL_SOUTHERN_BASE.minX}
            height={TACTICAL_SOUTHERN_BASE.maxZ - TACTICAL_SOUTHERN_BASE.minZ}
            fill={isTransparent ? 'rgba(30, 58, 138, 0.25)' : '#35403a'}
            stroke="#3B82F6"
            strokeWidth="2.5"
            rx="4"
          />
          <rect
            x={toSvgCoord(-7)}
            y={toSvgCoord(TACTICAL_SOUTHERN_BASE.minZ - 3)}
            width="14"
            height="6"
            fill={isTransparent ? 'rgba(148, 163, 184, 0.4)' : '#5C5852'}
          />
          <rect
            x={toSvgCoord(
              TACTICAL_SOUTHERN_BASE.runwayCenterX - TACTICAL_SOUTHERN_BASE.runwayHalfWidth
            )}
            y={toSvgCoord(
              TACTICAL_SOUTHERN_BASE.runwayCenterZ - TACTICAL_SOUTHERN_BASE.runwayHalfLength
            )}
            width={TACTICAL_SOUTHERN_BASE.runwayHalfWidth * 2}
            height={TACTICAL_SOUTHERN_BASE.runwayHalfLength * 2}
            fill={isTransparent ? 'rgba(30, 41, 59, 0.45)' : '#232522'}
            stroke="#d4af37"
            strokeDasharray="10 8"
            strokeWidth="1.5"
          />
          <rect
            x={toSvgCoord(TACTICAL_SOUTHERN_BASE.apron.minX)}
            y={toSvgCoord(TACTICAL_SOUTHERN_BASE.apron.minZ)}
            width={TACTICAL_SOUTHERN_BASE.apron.maxX - TACTICAL_SOUTHERN_BASE.apron.minX}
            height={TACTICAL_SOUTHERN_BASE.apron.maxZ - TACTICAL_SOUTHERN_BASE.apron.minZ}
            fill={isTransparent ? 'rgba(51, 65, 85, 0.35)' : '#2d302b'}
            stroke="#595e53"
            strokeWidth="1.5"
          />
          {TACTICAL_SOUTHERN_BASE.motorPads.map((pad, idx) => (
            <rect
              key={`rpad_${idx}`}
              x={toSvgCoord(pad.cx - pad.w / 2)}
              y={toSvgCoord(pad.cz - pad.d / 2)}
              width={pad.w}
              height={pad.d}
              fill={isTransparent ? 'rgba(148, 163, 184, 0.45)' : '#494d42'}
              stroke="#767c6a"
              strokeWidth="1"
            />
          ))}
        </g>

        <g>
          <rect
            x={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.minX)}
            y={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.minZ)}
            width={TACTICAL_NORTH_BASE_COMPOUND.maxX - TACTICAL_NORTH_BASE_COMPOUND.minX}
            height={TACTICAL_NORTH_BASE_COMPOUND.maxZ - TACTICAL_NORTH_BASE_COMPOUND.minZ}
            fill={isTransparent ? 'rgba(127, 29, 29, 0.25)' : '#44312b'}
            stroke="#EF4444"
            strokeWidth="2.5"
            rx="4"
          />
          <rect
            x={toSvgCoord(-7)}
            y={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.maxZ - 3)}
            width="14"
            height="6"
            fill={isTransparent ? 'rgba(148, 163, 184, 0.4)' : '#5C5852'}
          />
          <rect
            x={toSvgCoord(
              TACTICAL_NORTH_BASE_COMPOUND.runwayCenterX - TACTICAL_NORTH_BASE_COMPOUND.runwayHalfWidth
            )}
            y={toSvgCoord(
              TACTICAL_NORTH_BASE_COMPOUND.runwayCenterZ - TACTICAL_NORTH_BASE_COMPOUND.runwayHalfLength
            )}
            width={TACTICAL_NORTH_BASE_COMPOUND.runwayHalfWidth * 2}
            height={TACTICAL_NORTH_BASE_COMPOUND.runwayHalfLength * 2}
            fill={isTransparent ? 'rgba(30, 41, 59, 0.45)' : '#232522'}
            stroke="#d4af37"
            strokeDasharray="10 8"
            strokeWidth="1.5"
          />
          <rect
            x={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.apron.minX)}
            y={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.apron.minZ)}
            width={TACTICAL_NORTH_BASE_COMPOUND.apron.maxX - TACTICAL_NORTH_BASE_COMPOUND.apron.minX}
            height={TACTICAL_NORTH_BASE_COMPOUND.apron.maxZ - TACTICAL_NORTH_BASE_COMPOUND.apron.minZ}
            fill={isTransparent ? 'rgba(51, 65, 85, 0.35)' : '#322a27'}
            stroke="#6a544a"
            strokeWidth="1.5"
          />
          {TACTICAL_NORTH_BASE_COMPOUND.motorPads.map((pad, idx) => (
            <rect
              key={`nrpad_${idx}`}
              x={toSvgCoord(pad.cx - pad.w / 2)}
              y={toSvgCoord(pad.cz - pad.d / 2)}
              width={pad.w}
              height={pad.d}
              fill={isTransparent ? 'rgba(148, 163, 184, 0.45)' : '#4b3c35'}
              stroke="#7e6559"
              strokeWidth="1"
            />
          ))}
        </g>

        {/* Concrete City Buildings & Compounds */}
        {TACTICAL_GRID_COMPOUNDS.map((b, idx) => (
          <g key={`blk_${idx}`}>
            <rect
              x={toSvgCoord(b.x)}
              y={toSvgCoord(b.z)}
              width={b.w}
              height={b.d}
              fill={isTransparent ? 'rgba(100, 116, 139, 0.25)' : 'rgba(116, 105, 88, 0.55)'}
              stroke={isTransparent ? 'rgba(203, 213, 225, 0.42)' : '#4c4438'}
              strokeWidth="1.1"
            />
            <rect
              x={toSvgCoord(b.x + 4)}
              y={toSvgCoord(b.z + 4)}
              width={16}
              height={16}
              fill={isTransparent ? 'rgba(226, 232, 240, 0.62)' : '#B0A390'}
              stroke={isTransparent ? 'rgba(255, 255, 255, 0.68)' : '#3a332a'}
              strokeWidth="1.1"
              rx="0.8"
            />
          </g>
        ))}

        <g>
          <rect
            x={toSvgCoord(TACTICAL_MOSQUE_POS.x - TACTICAL_MOSQUE_POS.w / 2)}
            y={toSvgCoord(TACTICAL_MOSQUE_POS.z - TACTICAL_MOSQUE_POS.d / 2)}
            width={TACTICAL_MOSQUE_POS.w}
            height={TACTICAL_MOSQUE_POS.d}
            fill={isTransparent ? 'rgba(226, 232, 240, 0.68)' : '#B0A390'}
            stroke={isTransparent ? '#ffffff' : '#3a332a'}
            strokeWidth="1.2"
          />
          <circle
            cx={toSvgCoord(TACTICAL_MOSQUE_POS.x)}
            cy={toSvgCoord(TACTICAL_MOSQUE_POS.z)}
            r="5.5"
            fill={isTransparent ? 'rgba(203, 213, 225, 0.8)' : '#9C9283'}
            stroke={isTransparent ? '#ffffff' : '#3a332a'}
            strokeWidth="1"
          />
          <circle
            cx={toSvgCoord(TACTICAL_WATER_TOWER_POS.x)}
            cy={toSvgCoord(TACTICAL_WATER_TOWER_POS.z)}
            r={TACTICAL_WATER_TOWER_POS.r}
            fill={isTransparent ? 'rgba(226, 232, 240, 0.72)' : '#9E988E'}
            stroke={isTransparent ? '#ffffff' : '#3a332a'}
            strokeWidth="1.2"
          />
        </g>

        <rect x="0" y="0" width="1000" height="1000" fill={`url(#${gridId})`} />
      </svg>
    );
  }
);

BattlefieldSvgLayer.displayName = 'BattlefieldSvgLayer';

export const LiveTacticalRadar: React.FC<LiveTacticalRadarProps> = ({
  mode,
  localPos,
  localPlayerId,
  localPlayerName,
  myTeam,
  capturePoints,
  allPlayers,
  expanded,
  onToggleExpanded,
  onOpenScoreboard,
  ac130Active = false,
  spottedEnemies = [],
}) => {
  const tapRef = useRef<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const localMapPt = worldToMapPercent(localPos.x, localPos.z);
  const localDeg = worldYawToMapDeg(localPos.yaw);

  const teammates = useMemo(() => {
    if (mode !== 'mp') return [];
    return Object.values(allPlayers)
      .filter((p) => {
        if (p.id === localPlayerId) return false;
        const team = p.team === 'red' ? 'red' : 'blue';
        return team === myTeam && (p.isDeployed ?? true) && p.hp > 0;
      })
      .map((p) => {
        const { u, v } = worldToMapPercent(p.x, p.z);
        return {
          id: p.id,
          name: p.name,
          x: p.x,
          z: p.z,
          u,
          v,
          deg: worldYawToMapDeg(p.yaw),
        };
      });
  }, [allPlayers, localPlayerId, mode, myTeam]);

  const clampPanForZoom = (nextZoom: number, nextX: number, nextY: number) => {
    const maxOffset = Math.max(0, (nextZoom - 1) * 165);
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, nextX)),
      y: Math.max(-maxOffset, Math.min(maxOffset, nextY)),
    };
  };

  const handleZoomStep = (delta: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3, Math.round((prev + delta) * 10) / 10));
      setPan((p) => clampPanForZoom(next, p.x, p.y));
      return next;
    });
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const visibleNodes = Object.values(TACTICAL_MAP_NODES).filter(
    (node) => mode === 'mp' || node.kind === 'capture'
  );
  const captureNodes = Object.values(TACTICAL_MAP_NODES).filter(
    (node) => node.kind === 'capture'
  );

  return (
    <>
      {/* Top-Right Semi-Transparent Live Top-Down City Minimap */}
      <button
        type="button"
        data-testid="hud-minimap-button"
        {...makeMultiTouchTapProps(() => onToggleExpanded(!expanded), tapRef)}
        aria-label="فتح الخريطة التكتيكية"
        title="الخريطة التكتيكية (Tab)"
        style={{
          top: ac130Active ? 'calc(var(--safe-top) + 52px)' : 'var(--safe-top)',
          right: 'var(--safe-right)',
          background: 'rgba(15, 23, 42, 0.72)',
          border: '1.5px solid rgba(255, 255, 255, 0.28)',
        }}
        className="pointer-events-auto fixed z-30 w-[100px] h-[100px] min-[560px]:w-[135px] min-[560px]:h-[135px] rounded-2xl overflow-hidden shadow-[0_8px_28px_rgba(0,0,0,0.45)] hover:brightness-110 active:scale-90 transition-transform touch-none select-none cursor-pointer p-1.5"
      >
        <div
          dir="ltr"
          className="relative w-full h-full rounded-full overflow-hidden border border-sky-300/35 bg-transparent"
        >
          {/* Live North-Up Top-Down City Map centered on player world position */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: '416.6667%',
              height: '416.6667%',
              transform: `translate(${-((localPos.x + 500) / 10)}%, ${-((localPos.z + 500) / 10)}%)`,
              willChange: 'transform',
            }}
            className="pointer-events-none"
          >
            <BattlefieldSvgLayer idPrefix="compact" variant="transparent" />
          </div>

          {/* Subtle Radar Range Rings & North Indicator */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(148, 197, 255, 0.28)" strokeWidth="0.6" />
            <circle cx="50" cy="50" r="28" fill="none" stroke="rgba(148, 197, 255, 0.2)" strokeWidth="0.6" strokeDasharray="2 2" />
          </svg>

          <span
            style={{ left: '50%', top: '7%', transform: 'translate(-50%, -50%)' }}
            className="pointer-events-none absolute text-[8.5px] font-black leading-none text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
          >
            N
          </span>

          {/* Capture Nodes (A, B, C) colored Blue (Allies), Red (Enemies), White (Neutral) */}
          {captureNodes.map((node) => {
            const pt = projectEntityToCenteredRadar(
              node.x - localPos.x,
              node.z - localPos.z,
              COMPACT_RADAR_RANGE_M,
              40
            );
            const cp = node.captureId ? capturePoints[node.captureId] : undefined;
            const col =
              cp?.owner === 'blue'
                ? '#3B82F6'
                : cp?.owner === 'red'
                  ? '#EF4444'
                  : '#FFFFFF';
            return (
              <div
                key={`mini_cp_${node.id}`}
                style={{
                  left: `${pt.uPct}%`,
                  top: `${pt.vPct}%`,
                  borderColor: col,
                  color: col,
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-none absolute w-4 h-4 rounded-full bg-slate-950/75 border-[1.5px] flex items-center justify-center text-[7.5px] font-black leading-none shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
              >
                {node.code}
              </div>
            );
          })}

          {/* Live Allied Dots (Green / Light Blue) */}
          {teammates.map((ally) => {
            const pt = projectEntityToCenteredRadar(
              ally.x - localPos.x,
              ally.z - localPos.z,
              COMPACT_RADAR_RANGE_M,
              43
            );
            return (
              <span
                key={`mini_ally_${ally.id}`}
                style={{
                  left: `${pt.uPct}%`,
                  top: `${pt.vPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-none absolute w-2 h-2 rounded-full bg-[#22c55e] border border-white/90 shadow-[0_0_6px_rgba(34,197,94,0.9)]"
              />
            );
          })}

          {/* Spotted / Firing Enemy Dots (Red #EF4444) */}
          {spottedEnemies.map((enemy) => {
            const pt = projectEntityToCenteredRadar(
              enemy.x - localPos.x,
              enemy.z - localPos.z,
              COMPACT_RADAR_RANGE_M,
              43
            );
            return (
              <span
                key={`mini_enemy_${enemy.id}`}
                style={{
                  left: `${pt.uPct}%`,
                  top: `${pt.vPct}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="pointer-events-none absolute w-2.5 h-2.5 rounded-full bg-[#ef4444] border border-white shadow-[0_0_8px_rgba(239,68,68,0.95)]"
              />
            );
          })}

          {/* Center Blue Directional Player Arrow & Look Cone */}
          <div
            style={{
              left: '50%',
              top: '50%',
              transform: `translate(-50%, -50%) rotate(${localDeg}deg)`,
            }}
            className="pointer-events-none absolute w-9 h-9 flex items-center justify-center"
          >
            <svg
              viewBox="0 0 36 36"
              className="w-full h-full overflow-visible drop-shadow-[0_0_5px_rgba(59,130,246,0.95)]"
              aria-hidden="true"
            >
              <polygon points="18,18 9,1 27,1" fill="rgba(59, 130, 246, 0.28)" />
              <path
                d="M18 9 L24 25 L18 21.5 L12 25 Z"
                fill="#3B82F6"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Bottom-Right TAB Expand Pill */}
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/75 border border-white/25 text-[8px] font-bold text-white flex items-center gap-0.5">
          <Maximize2 className="w-2.5 h-2.5 text-slate-200" />
          <span className="font-mono">TAB</span>
        </span>
      </button>

      {/* Expanded Semi-Transparent Tactical Map Overlay */}
      {expanded && (
        <div
          dir="rtl"
          data-testid="expanded-tactical-map-overlay"
          onClick={() => onToggleExpanded(false)}
          className="pointer-events-auto fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-2.5 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              borderColor: 'rgba(255, 255, 255, 0.25)',
            }}
            className="w-[min(94vw,760px)] h-[min(80vh,620px)] rounded-2xl border flex flex-col overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.88)] text-[#F2F4F0]"
          >
            <div className="shrink-0 px-3 py-2 bg-slate-900/90 border-b border-white/15 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <LocateFixed className="w-4 h-4 text-amber-400 shrink-0" />
                <h2 className="text-xs sm:text-sm font-extrabold text-white truncate">
                  الخريطة التكتيكية المباشرة
                </h2>
                <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-white/15 text-[10px] font-mono text-slate-200 tabular-nums">
                  {zoom.toFixed(1)}x
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleZoomStep(-0.5)}
                  disabled={zoom <= 1}
                  aria-label="تصغير الخريطة"
                  className="w-8 h-8 rounded-lg bg-slate-800 border border-white/15 hover:border-amber-400 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomStep(0.5)}
                  disabled={zoom >= 3}
                  aria-label="تكبير الخريطة"
                  className="w-8 h-8 rounded-lg bg-slate-800 border border-white/15 hover:border-amber-400 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={handleResetView}
                    className="h-8 px-2 rounded-lg bg-slate-800 border border-white/15 hover:border-amber-400 text-[10px] font-bold cursor-pointer"
                  >
                    1x
                  </button>
                )}

                {mode === 'mp' && onOpenScoreboard && (
                  <button
                    type="button"
                    data-testid="expanded-map-scoreboard-btn"
                    onClick={() => {
                      onToggleExpanded(false);
                      onOpenScoreboard();
                    }}
                    className="h-8 px-2.5 rounded-lg bg-amber-500/20 border border-amber-400/70 text-amber-200 text-[11px] font-bold flex items-center gap-1 hover:brightness-110 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                    <span>لوحة النتائج</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="expanded-map-close-btn"
                  onClick={() => onToggleExpanded(false)}
                  aria-label="إغلاق الخريطة"
                  className="w-8 h-8 rounded-lg bg-red-950/70 border border-red-400/50 text-red-200 hover:bg-red-900/60 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              dir="ltr"
              onWheel={(e) => {
                e.preventDefault();
                handleZoomStep(e.deltaY < 0 ? 0.3 : -0.3);
              }}
              onPointerDown={(e) => {
                const pt = getLiveClientToLogical(e.clientX, e.clientY);
                dragRef.current = { active: true, lastX: pt.x, lastY: pt.y };
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore if unsupported
                }
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const pt = getLiveClientToLogical(e.clientX, e.clientY);
                const dx = pt.x - dragRef.current.lastX;
                const dy = pt.y - dragRef.current.lastY;
                dragRef.current.lastX = pt.x;
                dragRef.current.lastY = pt.y;
                setPan((prev) => clampPanForZoom(zoom, prev.x + dx, prev.y + dy));
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              onPointerCancel={() => {
                dragRef.current.active = false;
              }}
              className="relative flex-1 min-h-0 overflow-hidden bg-[#1e1b15] cursor-grab active:cursor-grabbing touch-none select-none"
            >
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: '50% 50%',
                }}
                className="relative w-full h-full transition-transform duration-75"
              >
                <BattlefieldSvgLayer idPrefix="expanded" />

                {visibleNodes.map((node) => {
                  const { u, v } = worldToMapPercent(node.x, node.z);
                  const cp = node.captureId ? capturePoints[node.captureId] : undefined;
                  const col =
                    node.kind === 'blue_base'
                      ? '#3B82F6'
                      : node.kind === 'red_base'
                        ? '#EF4444'
                        : cp?.owner === 'blue'
                          ? '#3B82F6'
                          : cp?.owner === 'red'
                            ? '#EF4444'
                            : '#FFFFFF';
                  return (
                    <div
                      key={`exp_node_${node.id}`}
                      style={{
                        left: `${u}%`,
                        top: `${v}%`,
                        transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                      }}
                      className="pointer-events-none absolute z-10 flex flex-col items-center"
                    >
                      <div
                        style={{
                          borderColor: col,
                          backgroundColor: 'rgba(20, 24, 20, 0.92)',
                        }}
                        className="relative w-9 h-9 rounded-full border-2 flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.85)]"
                      >
                        {node.kind === 'capture' && cp && cp.progress > 0 && cp.progress < 100 && (
                          <svg
                            viewBox="0 0 36 36"
                            className="absolute inset-0 w-full h-full -rotate-90"
                            aria-hidden="true"
                          >
                            <circle
                              cx="18"
                              cy="18"
                              r="16"
                              fill="none"
                              stroke={cp.capturingTeam === 'red' ? '#EF4444' : '#3B82F6'}
                              strokeWidth="3"
                              strokeDasharray={`${Math.round(cp.progress)}, 100`}
                            />
                          </svg>
                        )}
                        <span style={{ color: col }} className="text-xs font-black">
                          {node.code}
                        </span>
                      </div>
                      <span
                        dir="rtl"
                        style={{ borderColor: col }}
                        className="mt-0.5 px-1.5 py-0.5 rounded bg-[#141814]/90 border text-[9px] font-bold text-[#F2F4F0] whitespace-nowrap"
                      >
                        {node.shortLabelAr}
                        {cp && cp.progress > 0 && cp.progress < 100
                          ? ` (${Math.round(cp.progress)}%)`
                          : ''}
                      </span>
                    </div>
                  );
                })}

                {teammates.map((ally) => (
                  <div
                    key={`exp_ally_${ally.id}`}
                    style={{
                      left: `${ally.u}%`,
                      top: `${ally.v}%`,
                      transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                    }}
                    className="pointer-events-none absolute z-20 flex flex-col items-center"
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      style={{ transform: `rotate(${ally.deg}deg)` }}
                      aria-hidden="true"
                    >
                      <path
                        d="M12 2 L20 20 L12 16 L4 20 Z"
                        fill="#22C55E"
                        stroke="#F2F4F0"
                        strokeWidth="2"
                      />
                    </svg>
                    <span className="mt-0.5 px-1.5 rounded bg-[#141814]/90 border border-white/25 text-[9px] font-bold text-[#E2E8F0] whitespace-nowrap">
                      {ally.name}
                    </span>
                  </div>
                ))}

                {spottedEnemies.map((enemy) => {
                  const { u, v } = worldToMapPercent(enemy.x, enemy.z);
                  return (
                    <div
                      key={`exp_spot_${enemy.id}`}
                      style={{
                        left: `${u}%`,
                        top: `${v}%`,
                        transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                      }}
                      className="pointer-events-none absolute z-25 flex flex-col items-center"
                    >
                      <span className="w-3.5 h-3.5 rounded-full bg-red-500 border-2 border-white shadow-[0_0_10px_rgba(239,68,68,0.95)]" />
                    </div>
                  );
                })}

                <div
                  style={{
                    left: `${localMapPt.u}%`,
                    top: `${localMapPt.v}%`,
                    transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                  }}
                  className="pointer-events-none absolute z-30 flex flex-col items-center"
                >
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    style={{ transform: `rotate(${localDeg}deg)` }}
                    className="drop-shadow-[0_0_6px_rgba(253,224,71,0.95)]"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 2 L20 20 L12 16 L4 20 Z"
                      fill="#FDE047"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="mt-0.5 px-1.5 rounded bg-slate-900/95 border border-amber-400 text-[9px] font-extrabold text-amber-200 whitespace-nowrap">
                    {localPlayerName}
                  </span>
                </div>
              </div>

              <div className="pointer-events-none absolute top-2 right-2 w-9 h-9 rounded-full bg-slate-900/85 border border-white/25 flex items-center justify-center text-[10px] font-black text-white">
                N
              </div>
            </div>

            <div className="shrink-0 px-3 py-1.5 bg-slate-900/90 border-t border-white/15 flex items-center justify-between text-[10px] text-slate-300">
              <span>اسحب لتحريك الخريطة · عجلة الفأرة أو +/- للتكبير</span>
              <span className="font-mono text-amber-300" dir="ltr">
                [TAB] / [X]
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
