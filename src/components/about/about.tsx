"use client";

import AboutBackground from "./aboutBackground";
import AboutIntroduction from "./aboutIntroduction";

const About = () => {
  return (
    <section
      id="about"
      className="relative w-full overflow-x-hidden py-12 md:py-20"
    >
      <AboutBackground />
      <div className="mx-auto relative z-10 flex flex-col">
        <AboutIntroduction />
      </div>
    </section>
  );
};

export default About;
