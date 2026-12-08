import NavHome from "./navHome";
import MotionLiquidDock from "./motionLiquidDock";

const Navbar = () => {
  return (
    <nav className="pointer-events-none fixed inset-0 z-[999]">
      <NavHome />
      <MotionLiquidDock />
    </nav>
  );
};

export default Navbar;
