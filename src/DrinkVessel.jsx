import { useId } from 'react'
import { displayAmount } from './nutrientFact.js'
import {
  containerKind, drankMlOf, vesselCaption, vesselCapacityMl, vesselFillPlan, vesselKindLabel, vesselSource,
} from './containerViz.js'

const SHAPES = {
  bottle: {
    outline: 'M26 8h12v8c8 2 12 8 12 16v46c0 8-6 12-18 12s-18-4-18-12V32c0-8 4-14 12-16V8z',
    clip: 'M27 18h10c6 2 9 7 9 14v44c0 6-4 9-14 9s-14-3-14-9V32c0-7 3-12 9-14z',
    cap: 'M24 4h16v6H24z',
  },
  can: {
    outline: 'M16 16c0-6 7-10 16-10s16 4 16 10v62c0 6-7 10-16 10s-16-4-16-10V16z',
    clip: 'M18 18c0-4 6-7 14-7s14 3 14 7v58c0 4-6 7-14 7s-14-3-14-7V18z',
    cap: 'M16 16c0-6 7-10 16-10s16 4 16 10c0 4-7 7-16 7s-16-3-16-7z',
  },
  carton: {
    outline: 'M14 28 L32 8 L50 28 V86 H14 Z',
    clip: 'M17 30 L32 13 L47 30 V83 H17 Z',
    cap: 'M14 28 L32 8 L50 28 L32 22 Z',
  },
  cup: {
    outline: 'M16 22h32l-4 58H20L16 22z',
    clip: 'M19 26h26l-3.4 50H22.4L19 26z',
    cap: 'M14 18h36v6H14z',
  },
  unknown: {
    outline: 'M16 16h32v68H16z',
    clip: 'M19 19h26v62H19z',
    cap: 'M16 12h32v6H16z',
  },
}

function VesselSvg({ kind, ratio, caption, patternId }) {
  const shape = SHAPES[kind]
  const fillHeight = ratio == null ? 0 : Math.round(Math.min(ratio, 1) * 72)
  const liquidY = 86 - fillHeight
  return (
    <svg viewBox="0 0 64 96" role="img" aria-label={caption}>
      <defs>
        <pattern id={`${patternId}-hatch`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 6 L6 0" stroke="currentColor" strokeWidth="1.2" />
        </pattern>
        <clipPath id={`${patternId}-clip`}>
          <path d={shape.clip} />
        </clipPath>
      </defs>
      <path className="vessel-body" d={shape.outline} />
      {ratio != null && ratio > 0 && (
        <g clipPath={`url(#${patternId}-clip)`}>
          <rect className="vessel-liquid" x="8" y={liquidY} width="48" height={fillHeight + 4} />
          <rect className="vessel-liquid-pattern" x="8" y={liquidY} width="48" height={fillHeight + 4}
            fill={`url(#${patternId}-hatch)`} />
        </g>
      )}
      <path className="vessel-outline" d={shape.outline} />
      <path className="vessel-cap" d={shape.cap} />
    </svg>
  )
}

export default function DrinkVessel({ drink, drankMl, portion, size = 'md' }) {
  const source = vesselSource(drink, { drankMl, portion })
  const kind = containerKind(source)
  const plan = vesselFillPlan(source)
  const capacityMl = vesselCapacityMl(source)
  const shownMl = drankMlOf(source)
  const caption = vesselCaption(source)
  const patternId = `vessel-${useId().replace(/:/g, '')}`
  const units = plan.shown.length > 0 ? plan.shown : [null]

  return (
    <figure className={`drink-vessel ${kind} ${size}${plan.units.length === 0 ? ' unknown' : ''}`}>
      <div className="vessel-units">
        {units.map((ratio, index) => (
          <VesselSvg key={`${patternId}-${index}`} kind={kind} ratio={ratio} caption={caption}
            patternId={`${patternId}-${index}`} />
        ))}
        {plan.extra > 0 && <span className="vessel-extra">+{plan.extra}</span>}
      </div>
      <figcaption>
        <span className="vessel-kind">{vesselKindLabel(source)}</span>
        <span>
          {capacityMl == null && shownMl == null && '용량 미확인'}
          {capacityMl == null && shownMl != null && `마신 ${displayAmount(shownMl)}mL`}
          {capacityMl != null && shownMl == null && `${capacityMl}mL`}
          {capacityMl != null && shownMl != null && `${displayAmount(shownMl)}mL`}
        </span>
      </figcaption>
    </figure>
  )
}
