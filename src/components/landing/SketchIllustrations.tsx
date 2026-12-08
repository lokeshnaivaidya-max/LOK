import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const OrangeUnderlineSVG: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reduce = useReducedMotion();
  return (
    <svg
      viewBox="0 0 180 18"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <motion.path
        d="M4 11.5C44 5.5 118 4.2 176 9.5"
        stroke="#E77A48"
        strokeWidth="3.2"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.85, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.path
        d="M28 15C74 12 126 11.5 162 13.5"
        stroke="#E77A48"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.65, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
};

export const HeroSketchbookSVG: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reduce = useReducedMotion();

  return (
    <svg
      viewBox="0 0 520 400"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Top curved burnt orange doodle arrow */}
      <motion.path
        d="M292 50C312 18 352 18 356 45"
        stroke="#E77A48"
        strokeWidth="2.2"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, delay: 0.4 }}
      />
      <motion.path
        d="M348 40L357 48L362 37"
        stroke="#E77A48"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 1.0 }}
      />

      {/* Right side looping arrow */}
      <motion.path
        d="M446 132C462 170 462 215 446 250"
        stroke="#E77A48"
        strokeWidth="2"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, delay: 0.5 }}
      />
      <path
        d="M441 241L445 253L456 245"
        stroke="#E77A48"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Cobalt + doodles & diagonal sketch ticks */}
      <path d="M98 112V132M88 122H108" stroke="#304DA8" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M402 316V334M393 325H411" stroke="#304DA8" strokeWidth="2" strokeLinecap="round" />
      <path d="M180 356L187 343M191 358L198 345" stroke="#18213B" strokeWidth="2" strokeLinecap="round" opacity="0.6" />

      {/* Sketchbook tilted group */}
      <motion.g
        initial={reduce ? false : { opacity: 0, y: 12, rotate: -1 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: '260px 210px' }}
      >
        {/* Periwinkle backing cover sheet */}
        <path
          d="M114 106L255 96L392 98L422 288L276 302L126 300Z"
          fill="#DEE3FF"
          stroke="#18213B"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Open paper spread */}
        <path
          d="M124 96C174 90 222 92 260 104C298 92 346 88 398 92L414 276C360 272 308 278 270 292C228 280 176 278 134 282Z"
          fill="#FFFFFF"
          stroke="#18213B"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Center spine */}
        <path
          d="M260 104L270 292"
          stroke="#18213B"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* Left page ruled lines & password bullet entry */}
        <path d="M148 136H236" stroke="#18213B" strokeWidth="1.5" strokeLinecap="round" opacity="0.35" />
        <path d="M148 162H228" stroke="#18213B" strokeWidth="1.5" strokeLinecap="round" opacity="0.35" />
        <path d="M152 188H238" stroke="#E77A48" strokeWidth="3.5" strokeLinecap="round" opacity="0.55" />
        <path d="M150 218H242" stroke="#18213B" strokeWidth="1.5" strokeLinecap="round" opacity="0.35" />
        <path d="M152 246H226" stroke="#304DA8" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />

        {/* Password dots on left page */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle
            key={i}
            cx={154 + i * 12}
            cy={148}
            r="2.8"
            fill="#304DA8"
          />
        ))}

        {/* Orange bookmark tab */}
        <path
          d="M342 89L358 88L361 140L351 132L343 141Z"
          fill="#E77A48"
          stroke="#18213B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* Right page key sketch */}
        <circle cx="318" cy="176" r="14" stroke="#18213B" strokeWidth="2" fill="#FCE0CC" />
        <circle cx="318" cy="176" r="5" fill="#E77A48" />
        <path d="M332 176H376M364 176V185M373 176V183" stroke="#18213B" strokeWidth="2" strokeLinecap="round" />

        {/* Password dots on right page pill underline */}
        <rect
          x="292"
          y="206"
          width="94"
          height="20"
          rx="10"
          fill="#F6F7FA"
          stroke="#304DA8"
          strokeWidth="1.5"
        />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <circle key={i} cx={307 + i * 10.5} cy={216} r="2.3" fill="#18213B" />
        ))}

        <path d="M294 248H376" stroke="#18213B" strokeWidth="1.5" strokeLinecap="round" opacity="0.35" />
        <path d="M294 264H352" stroke="#E77A48" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      </motion.g>

      {/* Flowing hand-drawn curves below notebook */}
      <motion.path
        d="M90 330C156 322 218 336 276 328C328 320 384 300 428 294"
        stroke="#304DA8"
        strokeWidth="2"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.05, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.path
        d="M114 344C178 338 232 346 286 340"
        stroke="#E77A48"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.8"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, delay: 0.55 }}
      />
    </svg>
  );
};

export const HandDrawnKeySVG: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reduce = useReducedMotion();

  return (
    <svg viewBox="0 0 460 360" fill="none" className={className} aria-hidden="true">
      {/* Burnt orange curved arrow above bow */}
      <motion.path
        d="M138 148C136 92 184 62 232 82"
        stroke="#E77A48"
        strokeWidth="2.2"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
      />
      <path
        d="M225 74L235 83L222 88"
        stroke="#E77A48"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Cobalt + accent & swoops */}
      <path d="M332 92V112M322 102H342" stroke="#304DA8" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M298 286C330 278 358 258 378 232" stroke="#304DA8" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M312 298C338 292 362 276 380 256" stroke="#304DA8" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
      <path d="M132 234V246M126 240H138" stroke="#E77A48" strokeWidth="2" strokeLinecap="round" />

      {/* Diagonal Key body */}
      <motion.g
        initial={reduce ? false : { opacity: 0, scale: 0.95 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: '235px 185px' }}
      >
        <g transform="rotate(-42 235 185)">
          {/* Outer bow circle + blade shaft */}
          <path
            d="M166 146C136 146 112 169 112 198C112 227 136 250 166 250C191 250 212 234 218 212H352L364 198L352 184H336V198H322V184H306V200H292V184H218C212 162 191 146 166 146Z"
            fill="#FFFFFF"
            stroke="#18213B"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Prominent burnt orange inner circle in bow */}
          <circle
            cx="166"
            cy="198"
            r="23"
            fill="#E77A48"
            stroke="#18213B"
            strokeWidth="2"
          />
          {/* Inner paper ring dot */}
          <circle cx="152" cy="198" r="5" fill="#FFFFFF" />
          {/* Detail groove along blade */}
          <path d="M228 198H334" stroke="#304DA8" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
        </g>
      </motion.g>
    </svg>
  );
};

export const MagnifyingGlassSVG: React.FC<{
  found?: boolean;
  className?: string;
}> = ({ found = true, className = '' }) => {
  const reduce = useReducedMotion();

  return (
    <svg viewBox="0 0 280 220" fill="none" className={className} aria-hidden="true">
      {/* Soft periwinkle ambient halo */}
      <circle cx="154" cy="108" r="78" fill="#DEE3FF" opacity="0.85" />
      <circle cx="154" cy="108" r="90" stroke="#304DA8" strokeWidth="1.2" opacity="0.28" strokeDasharray="4 5" />

      {/* Orange doodle cross */}
      <path d="M224 44V60M216 52H232" stroke="#E77A48" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M62 162V174M56 168H68" stroke="#304DA8" strokeWidth="2" strokeLinecap="round" />

      {/* Magnifying glass */}
      <g transform="rotate(-12 150 108)">
        {/* Handle */}
        <rect
          x="144"
          y="156"
          width="16"
          height="58"
          rx="8"
          transform="rotate(-38 144 156)"
          fill="#18213B"
        />
        {/* Lens */}
        <circle
          cx="154"
          cy="104"
          r="48"
          fill="#FFFFFF"
          stroke="#18213B"
          strokeWidth="2.8"
        />
        <path
          d="M122 86C130 72 146 65 164 67"
          stroke="#304DA8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {found && (
          <motion.path
            d="M135 106L149 120L176 90"
            stroke="#E77A48"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
          />
        )}
      </g>
    </svg>
  );
};

export const FooterWavesSVG: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reduce = useReducedMotion();

  return (
    <svg
      viewBox="0 0 1440 160"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <motion.path
        d="M-40 105C180 30 390 145 640 72C890 -1 1140 120 1480 38"
        stroke="#E77A48"
        strokeWidth="3"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0.2, opacity: 0.7 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.path
        d="M-40 124C210 68 440 132 720 82C1000 32 1220 108 1480 62"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.9"
        initial={reduce ? false : { pathLength: 0.25, opacity: 0.6 }}
        whileInView={{ pathLength: 1, opacity: 0.9 }}
        viewport={{ once: true }}
        transition={{ duration: 1.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.path
        d="M-40 82C260 126 520 40 780 96C1040 152 1260 44 1480 92"
        stroke="#DEE3FF"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.65"
        initial={reduce ? false : { pathLength: 0.2, opacity: 0.4 }}
        whileInView={{ pathLength: 1, opacity: 0.65 }}
        viewport={{ once: true }}
        transition={{ duration: 1.7, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
};

export const MissingPageSketchSVG: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 380 260" fill="none" className={className} aria-hidden="true">
      {/* Soft periwinkle backing spread */}
      <path
        d="M66 56L186 48L298 54L316 206L194 218L76 210Z"
        fill="#DEE3FF"
        stroke="#18213B"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Left intact page */}
      <path
        d="M78 46C120 42 156 46 186 58L194 206C156 198 118 196 86 200Z"
        fill="#FFFFFF"
        stroke="#18213B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Right torn / missing page */}
      <path
        d="M186 58C214 48 250 44 282 48L268 82L284 102L264 128L286 154L276 200C244 198 214 200 194 206Z"
        fill="#FFFFFF"
        stroke="#18213B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Spine */}
      <path d="M186 58L194 206" stroke="#18213B" strokeWidth="1.6" strokeLinecap="round" />
      {/* Ruled lines on left page */}
      <path d="M102 88H166" stroke="#18213B" strokeWidth="1.4" strokeLinecap="round" opacity="0.32" />
      <path d="M104 112H164" stroke="#18213B" strokeWidth="1.4" strokeLinecap="round" opacity="0.32" />
      <path d="M106 136H156" stroke="#304DA8" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
      <path d="M108 164H162" stroke="#18213B" strokeWidth="1.4" strokeLinecap="round" opacity="0.32" />
      {/* Interrupted dashed path trailing off torn edge */}
      <motion.path
        d="M214 118C236 112 254 122 272 114"
        stroke="#E77A48"
        strokeWidth="2.4"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.75, delay: 0.2 }}
      />
      <motion.path
        d="M286 112C312 106 334 118 352 104"
        stroke="#E77A48"
        strokeWidth="2"
        strokeDasharray="5 7"
        strokeLinecap="round"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 0.9 }}
        transition={{ duration: 0.6, delay: 0.5 }}
      />
      {/* Crossed mark on missing edge */}
      <path d="M322 72L334 84M334 72L322 84" stroke="#304DA8" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
};

export const InterruptedPathSVG: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reduce = useReducedMotion();
  return (
    <svg viewBox="0 0 340 120" fill="none" className={className} aria-hidden="true">
      <motion.path
        d="M12 68C64 38 112 92 152 56"
        stroke="#304DA8"
        strokeWidth="2.2"
        strokeLinecap="round"
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
      />
      <motion.path
        d="M164 46L178 60M178 46L164 60"
        stroke="#E77A48"
        strokeWidth="2.4"
        strokeLinecap="round"
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35, delay: 0.4 }}
      />
      <motion.path
        d="M192 54C234 26 276 82 328 48"
        stroke="#18213B"
        strokeWidth="1.8"
        strokeDasharray="5 6"
        strokeLinecap="round"
        opacity="0.55"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 0.55 }}
        transition={{ duration: 0.6, delay: 0.45 }}
      />
    </svg>
  );
};

