const backgroundImage = "/__mockup/images/responsive-logo-background.png";

export function ResponsiveLogo() {
  return (
    <main
      aria-label="DeeDo ZeeYo logo background"
      className="relative h-screen min-h-[100svh] w-full overflow-hidden bg-[#0b2f22]"
      style={{ height: "100dvh" }}
    >
      <img
        src={backgroundImage}
        alt="DeeDo ZeeYo cannabis logo"
        className="absolute inset-0 h-full w-full object-contain object-center"
      />
    </main>
  );
}
