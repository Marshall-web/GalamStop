import { ArrowRight } from 'lucide-react';

interface HeroLandingProps {
  onExplore: () => void;
  visible: boolean;
}

export function HeroLanding({ onExplore, visible }: HeroLandingProps) {
  return (
    <section
      aria-label="TerraScope Overview"
      className={`pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-[1400ms] ease-out ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="max-w-5xl">
        <h1
          className="font-display font-normal text-[#F5EFE2] tracking-[-0.02em] select-none"
          style={{
            fontSize: 'clamp(3.35rem, min(14vw, calc(158 * var(--u))), 11.5rem)',
            lineHeight: 0.92,
            textWrap: 'balance',
          }}
        >
          See what’s changing.
        </h1>

        <p
          className="mx-auto text-[#F5EFE2]/82 font-sans-ui font-normal"
          style={{
            marginTop: 'clamp(1.35rem, calc(42 * var(--u)), 3rem)',
            fontSize: 'clamp(1rem, calc(19 * var(--u)), 1.32rem)',
            lineHeight: 1.4,
          }}
        >
          Earth is constantly changing.
          <br />
          Now you can see it happening.
        </p>

        <div
          className="flex justify-center"
          style={{ marginTop: 'clamp(1.75rem, calc(44 * var(--u)), 3.25rem)' }}
        >
          <button
            type="button"
            onClick={onExplore}
            aria-label="Enter environmental monitoring workspace"
            className="pointer-events-auto group flex items-center justify-center rounded-full border border-[#F5EFE2]/75 bg-transparent text-[#F5EFE2] transition-all duration-300 hover:border-[#F5EFE2] hover:bg-[#F5EFE2] hover:text-[#080B09] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A7D66D]"
            style={{
              width: 'clamp(52px, calc(58 * var(--u)), 68px)',
              height: 'clamp(52px, calc(58 * var(--u)), 68px)',
            }}
          >
            <ArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
