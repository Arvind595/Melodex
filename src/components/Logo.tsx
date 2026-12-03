/** Two overprinted discs, like two riso inks on one sheet. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <g style={{ isolation: 'isolate' }}>
        <circle cx="12" cy="16" r="10" fill="#ff48b0" />
        <circle cx="20" cy="16" r="10" fill="#0078bf" style={{ mixBlendMode: 'multiply' }} />
        <circle cx="20" cy="16" r="2.4" fill="#f6f4ef" />
      </g>
    </svg>
  )
}
