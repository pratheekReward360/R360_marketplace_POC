export default function StarSpinner() {
  const bars = 8;
  const duration = bars * 0.12;

  return (
    <div className="relative size-12">
      {Array.from({ length: bars }).map((_, i) => (
        <div
          key={i}
          className={`absolute top-1/2 left-1/2 w-1 h-4 bg-neutral-400 rounded-full animate-[fade_1s_linear_infinite] duration-[${duration}s]`}
          style={{
            transform: `
              translate(-50%, -50%)
              rotate(${(360 / bars) * i}deg)
              translateY(-18px)
            `,
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
    </div>
  );
}
