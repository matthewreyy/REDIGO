export function AmbientBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle Badminton Player & Court Lines Watermark on the Right */}
      <svg
        viewBox="0 0 760 900"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute right-0 top-0 h-full w-[62%] max-w-[820px] object-cover opacity-[0.07] text-ink hidden sm:block"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Minimal geometric court lines */}
        <path
          d="M140 860L320 420H720M220 860L370 420M160 660H740M250 520H740"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        {/* Dynamic badminton smash silhouette + shuttlecock arc */}
        <path
          d="M475 215C496 215 513 198 513 177C513 156 496 139 475 139C454 139 437 156 437 177C437 198 454 215 475 215Z"
          fill="currentColor"
        />
        <path
          d="M430 250C455 232 495 236 520 264L592 342C602 353 600 370 588 379C577 387 561 385 552 374L508 324L492 430L566 560C574 574 569 592 554 599C540 606 522 600 515 586L448 470L388 584C380 598 362 604 348 596C334 588 329 570 337 556L408 424L426 320L366 368C354 378 336 376 327 363C318 351 320 334 332 325L430 250Z"
          fill="currentColor"
        />
        {/* Racket & shuttlecock trajectory */}
        <path
          d="M578 340L648 242"
          stroke="currentColor"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <ellipse
          cx="676"
          cy="196"
          rx="34"
          ry="46"
          transform="rotate(34 676 196)"
          stroke="currentColor"
          strokeWidth="7"
        />
        <path
          d="M270 190C360 115 505 100 618 152"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="8 10"
          strokeLinecap="round"
        />
        <path
          d="M242 204L266 194L254 218L242 204Z"
          fill="currentColor"
        />
      </svg>

      {/* Smooth white/canvas gradient fade from left to keep typography sharp */}
      <div className="absolute inset-0 bg-gradient-to-r from-canvas via-canvas/95 to-canvas/45" />

      {/* Top-Left Soft Lime/Chartreuse Radial Glow */}
      <div className="absolute -top-28 -left-24 h-[460px] w-[460px] rounded-full bg-volt/22 blur-3xl" />

      {/* Bottom-Right Subtle Mint Radial Glow */}
      <div className="absolute -bottom-16 right-8 h-[420px] w-[420px] rounded-full bg-mint/15 blur-3xl" />
    </div>
  );
}
