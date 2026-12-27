export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img
        src="/propel.svg"
        alt=""
        aria-hidden="true"
        className="shrink-0 rounded-[10px]"
        style={{
          width: size,
          height: size,
        }}
      />
      <span className="font-display text-[22px] font-[730] tracking-[-.04em] text-cream">Propel</span>
    </span>
  );
}
