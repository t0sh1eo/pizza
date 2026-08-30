const BACKGROUND_URL =
  "https://images.unsplash.com/photo-1703793578040-07e1778b6b2c?crop=entropy&cs=srgb&fm=jpg&q=85&w=1920";

export const AmbientBackground = () => (
  <>
    <div
      aria-hidden="true"
      className="absolute inset-0 scale-110 bg-cover bg-center blur-2xl brightness-[0.35]"
      style={{ backgroundImage: `url(${BACKGROUND_URL})` }}
    />
    <div aria-hidden="true" className="absolute inset-0 bg-[#0a0a0a]/60" />
    <div
      aria-hidden="true"
      className="absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
      style={{ background: "radial-gradient(circle, rgba(212,175,55,0.14) 0%, transparent 65%)" }}
    />
    <div className="grain-overlay" aria-hidden="true" />
  </>
);
