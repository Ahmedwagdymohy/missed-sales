/** The product's mark: a till receipt with its last line torn away. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 2h14v15l-2.33 2-2.34-2-2.33 2-2.33-2-2.34 2L5 17z" fill="#141414" />
      <rect x="8" y="6" width="8" height="1.6" fill="#f4f3f1" />
      <rect x="8" y="9.4" width="5" height="1.6" fill="#f4f3f1" />
      <rect x="8" y="12.8" width="8" height="1.6" fill="#1d5fbf" />
    </svg>
  );
}
