import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Reveal from "@/components/Reveal";
import SectionLabel from "@/components/SectionLabel";
import TextReveal from "@/components/TextReveal";
import { gsap, reducedMotion } from "@/lib/motion";
import { reelVideos } from "@/lib/reelVideos";

export default function ReelShowcase() {
  const sectionRef = useRef(null);
  const viewportRef = useRef(null);
  const cardsRef = useRef([]);
  const videosRef = useRef([]);
  const activeVideoRef = useRef(null);
  const motionTweenRef = useRef(null);
  const restartMotionRef = useRef(null);
  const [playingIndex, setPlayingIndex] = useState(null);
  const [raisedIndex, setRaisedIndex] = useState(Math.floor(reelVideos.length / 2));
  const [playbackError, setPlaybackError] = useState(null);
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: true });

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return undefined;

    let didCenterInitially = false;
    const updateScrollEdges = () => {
      const left = viewport.scrollLeft > 4;
      const right = viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 4;
      setScrollEdges((current) =>
        current.left === left && current.right === right ? current : { left, right }
      );
    };
    const centerInitially = () => {
      if (didCenterInitially || !viewport.clientWidth || viewport.scrollWidth <= viewport.clientWidth) {
        return;
      }

      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
      didCenterInitially = true;
      updateScrollEdges();
    };

    updateScrollEdges();
    const frame = requestAnimationFrame(centerInitially);
    const resizeObserver = new ResizeObserver(() => {
      updateScrollEdges();
      centerInitially();
    });
    resizeObserver.observe(viewport);
    viewport.addEventListener("scroll", updateScrollEdges, { passive: true });
    window.addEventListener("resize", updateScrollEdges);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      viewport.removeEventListener("scroll", updateScrollEdges);
      window.removeEventListener("resize", updateScrollEdges);
    };
  }, []);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const cards = cardsRef.current.filter(Boolean);
    const videos = videosRef.current;
    if (!section || !viewport || !cards.length) return undefined;

    let hasSpread = false;
    const centerTrack = () => {
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    };
    const stackCards = () => {
      centerTrack();
      const center = viewport.scrollLeft + viewport.clientWidth / 2;
      gsap.set(cards, {
        x: (index) => center - (cards[index].offsetLeft + cards[index].offsetWidth / 2),
        y: 0,
        rotation: 0,
        scale: 0.92,
        overwrite: true,
      });
    };
    const stopMotion = () => {
      motionTweenRef.current?.kill();
      motionTweenRef.current = null;
    };
    const startMotion = () => {
      stopMotion();
      if (reducedMotion() || viewport.matches(":hover")) return;

      const maxScroll = viewport.scrollWidth - viewport.clientWidth;
      if (maxScroll <= 0) return;

      const startLoop = () => {
        motionTweenRef.current = gsap.to(viewport, {
          scrollLeft: maxScroll,
          duration: maxScroll / 30,
          ease: "none",
          repeat: -1,
          yoyo: true,
          overwrite: true,
        });
        if (viewport.matches(":hover") || activeVideoRef.current !== null) {
          motionTweenRef.current.pause();
        }
      };

      const currentScroll = viewport.scrollLeft;
      if (currentScroll > 1) {
        motionTweenRef.current = gsap.to(viewport, {
          scrollLeft: 0,
          duration: currentScroll / 30,
          ease: "none",
          overwrite: true,
          onComplete: startLoop,
        });
        if (viewport.matches(":hover") || activeVideoRef.current !== null) {
          motionTweenRef.current.pause();
        }
      } else {
        startLoop();
      }
    };
    restartMotionRef.current = startMotion;
    const setSpread = (animate) => {
      hasSpread = true;
      stackCards();

      if (animate) {
        gsap.to(cards, {
          x: 0,
          y: 0,
          rotation: 0,
          scale: 1,
          duration: 1.15,
          stagger: { each: 0.035, from: "center" },
          ease: "power3.out",
          overwrite: true,
          onComplete: startMotion,
        });
      } else {
        gsap.set(cards, { x: 0, y: 0, rotation: 0, scale: 1, overwrite: true });
      }
    };

    const context = gsap.context(() => {
      const middle = (cards.length - 1) / 2;
      gsap.set(cards, {
        zIndex: (index) => cards.length - Math.abs(index - middle),
        transformOrigin: "center center",
      });
      stackCards();

      if (reducedMotion()) {
        setSpread(false);
        return;
      }

      ScrollTrigger.create({
        trigger: section,
        start: "top 72%",
        once: true,
        onEnter: () => setSpread(true),
      });
    }, section);

    const handleResize = () => {
      stopMotion();
      if (hasSpread) {
        centerTrack();
        gsap.set(cards, { x: 0, y: 0, rotation: 0, scale: 1 });
        startMotion();
      } else {
        stackCards();
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      stopMotion();
      restartMotionRef.current = null;
      context.revert();
      videos.forEach((video) => video?.pause());
    };
  }, []);

  const resumeMotion = () => {
    const viewport = viewportRef.current;
    if (activeVideoRef.current !== null || !viewport) return;
    if (viewport.matches(":hover")) return;

    if (motionTweenRef.current) {
      motionTweenRef.current.resume();
    } else {
      restartMotionRef.current?.();
    }
  };

  const resumeMotionAfterPointerLeave = () => {
    requestAnimationFrame(() => {
      const viewport = viewportRef.current;
      if (activeVideoRef.current === null && viewport && !viewport.matches(":hover")) {
        resumeMotion();
      }
    });
  };

  const scrollReels = (direction) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    motionTweenRef.current?.kill();
    motionTweenRef.current = null;
    viewport.scrollLeft = Math.max(
      0,
      Math.min(viewport.scrollWidth - viewport.clientWidth, viewport.scrollLeft + direction * viewport.clientWidth * 0.8)
    );
  };

  const togglePlayback = async (index) => {
    const video = videosRef.current[index];
    if (!video) return;

    if (!video.paused) {
      video.pause();
      activeVideoRef.current = null;
      setPlayingIndex(null);
      resumeMotion();
      return;
    }

    motionTweenRef.current?.pause();
    videosRef.current.forEach((otherVideo, otherIndex) => {
      if (otherVideo && otherIndex !== index) otherVideo.pause();
    });

    activeVideoRef.current = index;
    setPlaybackError(null);
    video.muted = false;

    try {
      await video.play();
      setPlayingIndex(index);
    } catch (error) {
      activeVideoRef.current = null;
      setPlayingIndex(null);
      setPlaybackError(
        `Couldn't play ${reelVideos[index].title}: ${error.message || "please try again."}`
      );
      resumeMotion();
    }
  };

  const handleVideoEnded = (index) => {
    if (activeVideoRef.current !== index) return;
    activeVideoRef.current = null;
    setPlayingIndex(null);
    resumeMotion();
  };

  const handleVideoError = (index) => {
    if (activeVideoRef.current === index) {
      activeVideoRef.current = null;
      setPlayingIndex(null);
      resumeMotion();
    }
    setPlaybackError(`Couldn't load ${reelVideos[index].title}. Please try again.`);
  };

  return (
    <section
      ref={sectionRef}
      id="reels"
      onFocusCapture={() => motionTweenRef.current?.pause()}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) resumeMotion();
      }}
      className="relative isolate overflow-hidden bg-[#09080d] py-20 text-white md:py-28"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_55%,rgba(104,72,177,0.22),transparent_58%)]"
        aria-hidden="true"
      />
      <div className="container-editorial relative z-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <SectionLabel className="[&>span:last-child]:text-white/60">
            Short-form video
            </SectionLabel>
            <TextReveal
              as="h2"
              lines={["Stories in motion."]}
            className="mt-6 text-[clamp(1.9rem,3.8vw,3.1rem)] font-light tracking-[-0.03em] text-white"
            />
          </div>
          <Reveal className="max-w-sm" delay={0.1}>
            <p className="text-sm leading-relaxed text-white/60">
            Swipe or scroll through the reels. Choose any card to play it with sound; only one
            reel plays at a time.
            </p>
          </Reveal>
        </div>

        <div
          className="mt-10 flex items-center border-y border-white/15 py-4"
          aria-label="Video reels"
        >
          <span className="text-xs uppercase tracking-[0.14em] text-white/60">
            Video reels
          </span>
          <div className="ml-auto flex items-center gap-2">
            <span className="mr-2 text-xs text-white/50">
            {reelVideos.length} videos
            </span>
            <button
            type="button"
            onClick={() => scrollReels(-1)}
            onPointerEnter={() => motionTweenRef.current?.pause()}
            onPointerLeave={resumeMotionAfterPointerLeave}
            disabled={!scrollEdges.left}
            aria-label="Scroll to previous reels"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-30"
            >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
            type="button"
            onClick={() => scrollReels(1)}
            onPointerEnter={() => motionTweenRef.current?.pause()}
            onPointerLeave={resumeMotionAfterPointerLeave}
            disabled={!scrollEdges.right}
            aria-label="Scroll to more reels"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-30"
            >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

      </div>
      <div
        ref={viewportRef}
        role="region"
        aria-label="Scrollable reel gallery"
        tabIndex={0}
        onPointerEnter={() => motionTweenRef.current?.pause()}
        onPointerLeave={resumeMotionAfterPointerLeave}
        onFocusCapture={() => motionTweenRef.current?.pause()}
        onBlurCapture={(event) => {
          const viewport = viewportRef.current;
          if (!event.currentTarget.contains(event.relatedTarget) && !viewport?.matches(":hover")) {
            resumeMotion();
          }
        }}
        className="relative left-1/2 mt-8 h-[clamp(24rem,48vw,46rem)] w-screen -translate-x-1/2 overflow-x-auto overscroll-x-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mt-12"
      >
        <div className="relative flex h-full w-max items-center gap-4 md:gap-6">
          {reelVideos.map((video, index) => {
            const isPlaying = playingIndex === index;
            const isRaised = raisedIndex === index;

            return (
              <article
                key={video.slug}
                ref={(element) => {
                  cardsRef.current[index] = element;
                }}
                onPointerEnter={() => setRaisedIndex(index)}
                onPointerDown={() => setRaisedIndex(index)}
                onFocusCapture={() => setRaisedIndex(index)}
                style={{
                  zIndex: isRaised
                    ? reelVideos.length + 1
                    : reelVideos.length - Math.abs(index - Math.floor(reelVideos.length / 2)),
                }}
                className="relative w-[clamp(7.5rem,16vw,20rem)] flex-none"
              >
                <div
                  className={`relative aspect-[9/16] overflow-hidden rounded-2xl border shadow-2xl shadow-black/30 transition-colors md:rounded-3xl ${
                    isRaised ? "border-white/80" : "border-white/15"
                  }`}
                >
                  <video
                    ref={(element) => {
                      videosRef.current[index] = element;
                    }}
                    src={video.src}
                    poster={video.poster}
                    preload="none"
                    playsInline
                    aria-label={video.title}
                    onEnded={() => handleVideoEnded(index)}
                    onError={() => handleVideoError(index)}
                    className={`absolute inset-0 h-full w-full ${
                      video.fit === "contain" ? "object-contain" : "object-cover"
                    }`}
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => togglePlayback(index)}
                    aria-label={`${isPlaying ? "Pause" : "Play"} ${video.title}`}
                    className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-white text-black shadow-lg transition hover:scale-105 hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  >
                    {isPlaying ? (
                      <Pause className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                  {isRaised ? (
                    <p className="absolute inset-x-0 bottom-0 truncate px-3 pb-3 pt-8 text-xs font-medium text-white md:px-4 md:pb-4 md:text-sm">
                      {video.title}
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 bg-gradient-to-r from-[#09080d] to-transparent md:w-24"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-gradient-to-l from-[#09080d] to-transparent md:w-24"
          aria-hidden="true"
        />
      </div>
      {playbackError ? (
        <p role="alert" className="relative z-10 mt-2 text-center text-sm text-red-300">
          {playbackError}
        </p>
      ) : null}
    </section>
  );
}
