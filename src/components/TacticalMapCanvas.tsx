import React, { useMemo } from 'react';
import { Lock } from 'lucide-react';
import {
  CapturePointsMap,
  SpawnPointId,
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
  getTacticalNodeLabel,
  getTacticalSCurveRoadX,
  worldToMapPercent,
  worldYawToMapDeg,
} from '../multiplayer/tacticalMap';
import { isSpawnPointAvailable } from '../multiplayer/roomLogic';

interface TacticalMapCanvasProps {
  myTeam: TeamId;
  localPlayerId: string;
  capturePoints: CapturePointsMap;
  selectedSpawn: SpawnPointId;
  onSelectSpawn: (spawnId: SpawnPointId) => void;
  allPlayers: Record<string, SyncedPlayerState>;
}

function toSvgCoord(worldVal: number): number {
  return worldVal + 500;
}

export const TacticalMapCanvas: React.FC<TacticalMapCanvasProps> = ({
  myTeam,
  localPlayerId,
  capturePoints,
  selectedSpawn,
  onSelectSpawn,
  allPlayers,
}) => {
  const sCurvePathD = useMemo(() => {
    const pts: string[] = [];
    for (let wz = -350; wz <= 350; wz += 25) {
      pts.push(`${toSvgCoord(getTacticalSCurveRoadX(wz))},${toSvgCoord(wz)}`);
    }
    return `M ${pts.join(' L ')}`;
  }, []);

  // Strictly teammates only — never display enemy positions on deploy map
  const friendlyArrows = useMemo(() => {
    return Object.values(allPlayers)
      .filter((p) => {
        const team = p.team === 'red' ? 'red' : 'blue';
        return team === myTeam && (p.isDeployed ?? true) && p.hp > 0;
      })
      .map((p) => {
        const { u, v } = worldToMapPercent(p.x, p.z);
        const deg = worldYawToMapDeg(p.yaw);
        return {
          id: p.id,
          name: p.name,
          isLocal: p.id === localPlayerId,
          u,
          v,
          deg,
        };
      });
  }, [allPlayers, localPlayerId, myTeam]);

  const nodes = Object.values(TACTICAL_MAP_NODES);

  return (
    <div
      dir="ltr"
      data-testid="tactical-deploy-map"
      className="relative w-full h-full min-h-0 rounded-lg border border-[#4A5243] overflow-hidden bg-[#27231b] shadow-[inset_0_0_40px_rgba(0,0,0,0.65)]"
    >
      {/* Topographic + 8x10 City + River & Arch Bridge SVG Map mirrored 1:1 from 3D World */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-label="خريطة المعركة التكتيكية"
      >
        <defs>
          <radialGradient id="desertGroundGrad" cx="50%" cy="50%" r="72%">
            <stop offset="0%" stopColor="#9d8b6b" />
            <stop offset="60%" stopColor="#7a6b50" />
            <stop offset="100%" stopColor="#524633" />
          </radialGradient>
          <pattern id="tacGrid" width="125" height="125" patternUnits="userSpaceOnUse">
            <path
              d="M 125 0 L 0 0 0 125"
              fill="none"
              stroke="rgba(242,244,240,0.14)"
              strokeWidth="1.2"
            />
          </pattern>
        </defs>

        {/* Desert Terrain Backdrop */}
        <rect x="0" y="0" width="1000" height="1000" fill="url(#desertGroundGrad)" />

        {/* Expanded 8x10 City Urban Zone (North & South Bank Beds) */}
        <rect
          x={toSvgCoord(-164)}
          y={toSvgCoord(-160)}
          width="328"
          height="126"
          fill="#8f7e61"
          stroke="#6b5e47"
          strokeWidth="1.5"
          rx="2"
        />
        <rect
          x={toSvgCoord(-164)}
          y={toSvgCoord(34)}
          width="328"
          height="126"
          fill="#8f7e61"
          stroke="#6b5e47"
          strokeWidth="1.5"
          rx="2"
        />

        {/* Orthogonal 7m Alleys */}
        {TACTICAL_GRID_ALLEY_CENTERS_X.map((ax) => (
          <React.Fragment key={`ax_${ax}`}>
            <rect x={toSvgCoord(ax - 3.5)} y={toSvgCoord(-158)} width="7" height="124" fill="#9a8869" />
            <rect x={toSvgCoord(ax - 3.5)} y={toSvgCoord(34)} width="7" height="124" fill="#9a8869" />
          </React.Fragment>
        ))}
        {TACTICAL_GRID_ALLEY_CENTERS_Z.map((az) => (
          <rect
            key={`az_${az}`}
            x={toSvgCoord(-162)}
            y={toSvgCoord(az - 3.5)}
            width="324"
            height="7"
            fill="#9a8869"
          />
        ))}

        {/* East-West Cross Avenues & Corniche */}
        {TACTICAL_MAIN_EW_AVENUES_Z.map((ez) => {
          const w = Math.abs(Math.abs(ez) - 29.5) < 1 ? 11 : 7;
          return (
            <rect
              key={`ew_${ez}`}
              x={toSvgCoord(-172)}
              y={toSvgCoord(ez - w / 2)}
              width="344"
              height={w}
              fill="#5C5852"
            />
          );
        })}

        {/* River Basin (44m Muddy Banks + 32m Water Channel along Z = 0) */}
        <rect
          x="0"
          y={toSvgCoord(-TACTICAL_RIVER_HALF_WIDTH)}
          width="1000"
          height={TACTICAL_RIVER_HALF_WIDTH * 2}
          fill="#7A6A53"
        />
        <rect
          x="0"
          y={toSvgCoord(-TACTICAL_RIVER_WATER_HALF)}
          width="1000"
          height={TACTICAL_RIVER_WATER_HALF * 2}
          fill="#2B4C59"
        />

        {/* Straight 16m Main Asphalt Highway along X = 0 */}
        <path
          d={sCurvePathD}
          fill="none"
          stroke="#8A7F70"
          strokeWidth={(TACTICAL_MAIN_ROAD_HALF_WIDTH + 2.5) * 2}
        />
        <path
          d={sCurvePathD}
          fill="none"
          stroke="#5C5852"
          strokeWidth={TACTICAL_MAIN_ROAD_HALF_WIDTH * 2}
        />

        {/* Main Arch Concrete Bridge at (0, 0) */}
        <rect
          x={toSvgCoord(-TACTICAL_BRIDGE_HALF_WIDTH)}
          y={toSvgCoord(-TACTICAL_BRIDGE_HALF_LENGTH)}
          width={TACTICAL_BRIDGE_HALF_WIDTH * 2}
          height={TACTICAL_BRIDGE_HALF_LENGTH * 2}
          fill="#54504A"
          stroke="#9E988E"
          strokeWidth="2.2"
        />
        <line
          x1={toSvgCoord(0)}
          y1={toSvgCoord(-TACTICAL_BRIDGE_HALF_LENGTH + 2)}
          x2={toSvgCoord(0)}
          y2={toSvgCoord(TACTICAL_BRIDGE_HALF_LENGTH - 2)}
          stroke="#C29B48"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        {/* Southern Airfield Compound */}
        <g>
          <rect
            x={toSvgCoord(TACTICAL_SOUTHERN_BASE.minX)}
            y={toSvgCoord(TACTICAL_SOUTHERN_BASE.minZ)}
            width={TACTICAL_SOUTHERN_BASE.maxX - TACTICAL_SOUTHERN_BASE.minX}
            height={TACTICAL_SOUTHERN_BASE.maxZ - TACTICAL_SOUTHERN_BASE.minZ}
            fill="#3a3d35"
            stroke="#6a7060"
            strokeWidth="2.5"
            rx="4"
          />
          <rect
            x={toSvgCoord(-8)}
            y={toSvgCoord(TACTICAL_SOUTHERN_BASE.minZ - 3)}
            width="16"
            height="6"
            fill="#5C5852"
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
            fill="#232522"
            stroke="#d4af37"
            strokeDasharray="10 8"
            strokeWidth="1.5"
          />
          <rect
            x={toSvgCoord(TACTICAL_SOUTHERN_BASE.apron.minX)}
            y={toSvgCoord(TACTICAL_SOUTHERN_BASE.apron.minZ)}
            width={TACTICAL_SOUTHERN_BASE.apron.maxX - TACTICAL_SOUTHERN_BASE.apron.minX}
            height={TACTICAL_SOUTHERN_BASE.apron.maxZ - TACTICAL_SOUTHERN_BASE.apron.minZ}
            fill="#2d302b"
            stroke="#595e53"
            strokeWidth="1.5"
          />
          {TACTICAL_SOUTHERN_BASE.motorPads.map((pad, idx) => (
            <rect
              key={`pad_${idx}`}
              x={toSvgCoord(pad.cx - pad.w / 2)}
              y={toSvgCoord(pad.cz - pad.d / 2)}
              width={pad.w}
              height={pad.d}
              fill="#494d42"
              stroke="#767c6a"
              strokeWidth="1"
            />
          ))}
        </g>

        {/* Mirrored Northern Red Base Compound */}
        <g>
          <rect
            x={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.minX)}
            y={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.minZ)}
            width={TACTICAL_NORTH_BASE_COMPOUND.maxX - TACTICAL_NORTH_BASE_COMPOUND.minX}
            height={TACTICAL_NORTH_BASE_COMPOUND.maxZ - TACTICAL_NORTH_BASE_COMPOUND.minZ}
            fill="#3f332c"
            stroke="#7b6154"
            strokeWidth="2.5"
            rx="4"
          />
          <rect
            x={toSvgCoord(-8)}
            y={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.maxZ - 3)}
            width="16"
            height="6"
            fill="#5C5852"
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
            fill="#232522"
            stroke="#d4af37"
            strokeDasharray="10 8"
            strokeWidth="1.5"
          />
          <rect
            x={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.apron.minX)}
            y={toSvgCoord(TACTICAL_NORTH_BASE_COMPOUND.apron.minZ)}
            width={TACTICAL_NORTH_BASE_COMPOUND.apron.maxX - TACTICAL_NORTH_BASE_COMPOUND.apron.minX}
            height={TACTICAL_NORTH_BASE_COMPOUND.apron.maxZ - TACTICAL_NORTH_BASE_COMPOUND.apron.minZ}
            fill="#322a27"
            stroke="#6a544a"
            strokeWidth="1.5"
          />
          {TACTICAL_NORTH_BASE_COMPOUND.motorPads.map((pad, idx) => (
            <rect
              key={`npad_${idx}`}
              x={toSvgCoord(pad.cx - pad.w / 2)}
              y={toSvgCoord(pad.cz - pad.d / 2)}
              width={pad.w}
              height={pad.d}
              fill="#4b3c35"
              stroke="#7e6559"
              strokeWidth="1"
            />
          ))}
        </g>

        {/* 8x10 Structured Grid Modular Compounds */}
        {TACTICAL_GRID_COMPOUNDS.map((b, idx) => (
          <g key={`blk_${idx}`}>
            <rect
              x={toSvgCoord(b.x)}
              y={toSvgCoord(b.z)}
              width={b.w}
              height={b.d}
              fill="rgba(116, 105, 88, 0.55)"
              stroke="#4c4438"
              strokeWidth="1.1"
            />
            <rect
              x={toSvgCoord(b.x + 4)}
              y={toSvgCoord(b.z + 4)}
              width={16}
              height={16}
              fill="#B0A390"
              stroke="#3a332a"
              strokeWidth="0.9"
              rx="0.6"
            />
          </g>
        ))}

        {/* Landmarks: Grand Mosque (-45, +85) & Water Tower (+45, -85) */}
        <g>
          <rect
            x={toSvgCoord(TACTICAL_MOSQUE_POS.x - TACTICAL_MOSQUE_POS.w / 2)}
            y={toSvgCoord(TACTICAL_MOSQUE_POS.z - TACTICAL_MOSQUE_POS.d / 2)}
            width={TACTICAL_MOSQUE_POS.w}
            height={TACTICAL_MOSQUE_POS.d}
            fill="#B0A390"
            stroke="#3a332a"
            strokeWidth="1.2"
          />
          <circle
            cx={toSvgCoord(TACTICAL_MOSQUE_POS.x)}
            cy={toSvgCoord(TACTICAL_MOSQUE_POS.z)}
            r="5.5"
            fill="#9C9283"
            stroke="#3a332a"
            strokeWidth="1"
          />
          <circle
            cx={toSvgCoord(TACTICAL_WATER_TOWER_POS.x)}
            cy={toSvgCoord(TACTICAL_WATER_TOWER_POS.z)}
            r={TACTICAL_WATER_TOWER_POS.r}
            fill="#9E988E"
            stroke="#3a332a"
            strokeWidth="1.2"
          />
        </g>

        {/* Tactical Sector Grid */}
        <rect x="0" y="0" width="1000" height="1000" fill="url(#tacGrid)" />
      </svg>

      {/* Grid Sector Stamp & Compass Rose Overlay */}
      <div className="pointer-events-none absolute top-2 left-2.5 px-2 py-0.5 rounded bg-[#1A1D18]/80 border border-[#4A5243] text-[10px] font-mono text-[#A8B0A0]">
        GRID: 03-14 / SECTOR E4
      </div>

      {/* Compass Rose top-right */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 w-11 h-11 rounded-full bg-[#1A1D18]/75 border border-[#4A5243] flex items-center justify-center text-[10px] font-extrabold text-[#E6C25A]">
        <span className="absolute -top-0.5">N</span>
        <span className="absolute -bottom-0.5 text-[#A8B0A0] text-[8px]">S</span>
        <span className="absolute left-1 text-[#A8B0A0] text-[8px]">W</span>
        <span className="absolute right-1 text-[#A8B0A0] text-[8px]">E</span>
        <div className="w-4 h-4 rotate-45 border border-[#D4AF37]/70" />
      </div>

      {/* Teammate-Only Directional Arrows */}
      {friendlyArrows.map((arrow) => {
        const teamHex = myTeam === 'blue' ? '#3B82F6' : '#EF4444';
        return (
          <div
            key={`ally_${arrow.id}`}
            data-testid="map-friendly-arrow"
            title={arrow.name}
            style={{
              left: `${arrow.u}%`,
              top: `${arrow.v}%`,
              transform: `translate(-50%, -50%) rotate(${arrow.deg}deg)`,
            }}
            className="pointer-events-none absolute z-10"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 2 L20 20 L12 16 L4 20 Z"
                fill={arrow.isLocal ? '#D4AF37' : teamHex}
                stroke="#F2F4F0"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        );
      })}

      {/* Interactive Base & Capture Point Markers */}
      {nodes.map((node) => {
        const { u, v } = worldToMapPercent(node.x, node.z);
        const available = isSpawnPointAvailable(node.id, myTeam, capturePoints);
        const isSelected = selectedSpawn === node.id;
        const dynamicLabel = getTacticalNodeLabel(node.id, myTeam);
        const placeLabelAbove = v > 82;

        const cp = node.captureId ? capturePoints[node.captureId] : undefined;
        let markerColor = '#FFFFFF';
        if (node.kind === 'blue_base') markerColor = '#3B82F6';
        else if (node.kind === 'red_base') markerColor = '#EF4444';
        else if (cp?.owner === 'blue') markerColor = '#3B82F6';
        else if (cp?.owner === 'red') markerColor = '#EF4444';

        const statusSub =
          node.kind === 'capture'
            ? cp?.owner === 'neutral'
              ? cp.progress > 0
                ? `جاري السيطرة (${Math.round(cp.progress)}%)`
                : 'نقطة محايدة'
              : cp?.owner === myTeam
                ? isSelected
                  ? 'نقطة الانتشار المحددة'
                  : 'تحت سيطرة فريقك'
                : 'تحت سيطرة العدو (مقفل)'
            : node.kind === (myTeam === 'blue' ? 'blue_base' : 'red_base')
              ? isSelected
                ? 'نقطة الانتشار المحددة'
                : 'القاعدة الرئيسية'
              : 'مقفل (قاعدة الخصم)';

        return (
          <button
            key={node.id}
            type="button"
            data-testid={`map-node-${node.id}`}
            disabled={!available}
            onClick={() => available && onSelectSpawn(node.id)}
            style={{ left: `${u}%`, top: `${v}%` }}
            className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 group flex items-center ${
              placeLabelAbove ? 'flex-col-reverse' : 'flex-col'
            } ${available ? 'cursor-pointer' : 'cursor-not-allowed'}`}
          >
            {/* Outer Selection Crosshair Ring */}
            <div className="relative flex items-center justify-center">
              {isSelected && (
                <span
                  style={{ borderColor: markerColor }}
                  className="absolute w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 animate-pulse shadow-[0_0_22px_rgba(212,175,55,0.65)]"
                />
              )}

              <div
                style={{
                  backgroundColor: 'rgba(26, 29, 24, 0.92)',
                  borderColor: markerColor,
                  boxShadow: isSelected ? `0 0 18px ${markerColor}` : '0 4px 12px rgba(0,0,0,0.8)',
                }}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 flex items-center justify-center relative"
              >
                {node.kind === 'capture' && cp && cp.progress > 0 && cp.progress < 100 && (
                  <svg
                    viewBox="0 0 36 36"
                    className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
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

                {!available && node.kind !== 'capture' ? (
                  <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F87171]" />
                ) : !available && cp?.owner !== 'neutral' ? (
                  <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F87171]" />
                ) : (
                  <span
                    style={{ color: markerColor }}
                    className="text-xs sm:text-sm font-black tracking-tight"
                  >
                    {node.code}
                  </span>
                )}
              </div>
            </div>

            {/* Label Tag */}
            <div
              dir="rtl"
              style={{
                backgroundColor: isSelected ? 'rgba(26, 29, 24, 0.96)' : 'rgba(26, 29, 24, 0.88)',
                borderColor: isSelected ? '#D4AF37' : markerColor,
              }}
              className={`${
                placeLabelAbove ? 'mb-1' : 'mt-1'
              } px-1.5 sm:px-2 py-0.5 rounded border text-center whitespace-nowrap shadow-[0_3px_10px_rgba(0,0,0,0.85)]`}
            >
              <div className="text-[10px] sm:text-[11px] font-extrabold text-[#F2F4F0] leading-tight">
                {dynamicLabel.labelAr}
              </div>
              <div
                className="text-[9px] font-bold leading-tight"
                style={{
                  color: available ? '#E6C25A' : cp?.owner === 'neutral' ? '#FFFFFF' : '#F87171',
                }}
              >
                {statusSub}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
