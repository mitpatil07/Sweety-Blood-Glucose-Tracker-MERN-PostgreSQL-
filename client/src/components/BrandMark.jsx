export default function BrandMark() {
  return (
    <span className="brand-wordmark">
      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="brand-glyph"
      >
        <path
          d="M2 11.5h3.5l2.2-5 3.4 9 2.3-4H18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>sweety</span>
      <span className="brand-dot" aria-hidden="true" />
    </span>
  );
}
