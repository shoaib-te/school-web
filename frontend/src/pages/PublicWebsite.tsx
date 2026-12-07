import { AnimatePresence, motion, type Variants } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fadeUp, staggerIn } from '../lib/motion'

const photos = {
  hero: 'https://images.unsplash.com/photo-1636202339022-7d67f7447e3a?auto=format&fit=crop&w=1400&q=85',
  classroom:
    'https://images.unsplash.com/photo-1527822618093-743f3e57977c?auto=format&fit=crop&w=1000&q=85',
  reading:
    'https://images.unsplash.com/photo-1649386525679-214da4fa6676?auto=format&fit=crop&w=1000&q=85',
}

const programs = [
  {
    number: '01',
    name: 'Early Years',
    ages: 'AGES 3–5',
    description:
      'A joyful first chapter filled with play, discovery, and big little milestones.',
    color: '#f3a077',
    icon: '✳',
  },
  {
    number: '02',
    name: 'Elementary',
    ages: 'AGES 6–10',
    description:
      'Growing curious minds through hands-on learning and meaningful connection.',
    color: '#e0e6d7',
    icon: '✺',
  },
  {
    number: '03',
    name: 'Beyond the Classroom',
    ages: 'ALL AGES',
    description:
      'Art, nature, movement, and more room to discover what makes them shine.',
    color: '#F2EBF8',
    icon: '✦',
  },
]

const headingReveal: Variants = {
  hidden: { opacity: 0, y: 22, filter: 'blur(6px)' },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 0.62, ease: [0.22, 1, 0.36, 1] },
  },
}

const cardDrift: Variants = {
  hidden: { opacity: 0, x: 10, y: 24, scale: 0.985, rotate: 1 },
  visible: {
    opacity: 1,
    x: 0,
    y: 0,
    scale: 1,
    rotate: 0,
    transition: { duration: 0.58, ease: [0.22, 1, 0.36, 1] },
  },
}

const badgePop: Variants = {
  hidden: { opacity: 0, scale: 0.72, rotate: -10 },
  visible: {
    opacity: 1,
    scale: 1,
    rotate: 0,
    transition: { type: 'spring', stiffness: 340, damping: 18 },
  },
}

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={diagonal ? 18 : 19}
      height={diagonal ? 18 : 19}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {diagonal ? (
        <path d="M5 19 19 5M7 5h12v12" />
      ) : (
        <path d="M4 12h16m-7-7 7 7-7 7" />
      )}
    </svg>
  )
}

function Logo({ light = false }: { light?: boolean }) {
  return (
    <a
      href="#top"
      className={`inline-flex items-center gap-2.5 ${
        light ? 'text-white' : 'text-[#202924]'
      }`}
      aria-label="Little Oak School, back to top"
    >
      <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f3a077] text-[#202924] shadow-[0_0_24px_rgba(37,62,54,.16)]">
        <svg
          aria-hidden="true"
          width="27"
          height="27"
          viewBox="0 0 32 32"
          fill="none"
        >
          <path
            d="M16 25V12m0 9-6-5m6 2 6-5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M16 4c-4 0-7 2.5-7 6-3.5.2-5 2.6-5 5.2C4 18.4 6.5 21 10 21h12c3.5 0 6-2.6 6-5.8 0-2.6-1.5-5-5-5.2 0-3.5-3-6-7-6Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M12 27h8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="font-display text-[24px] leading-none font-bold tracking-[-0.055em]">
        little oak
        <span className="mt-1.5 block font-sans text-[9px] font-bold tracking-[0.23em] uppercase">
          school &amp; community
        </span>
      </span>
    </a>
  )
}

export function PublicWebsite() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    document.title = 'Little Oak School — A place to grow, together'
  }, [])

  const sectionLinks = [
    ['Our approach', '#about'],
    ['Programs', '#programs'],
    ['Life at Little Oak', '#life'],
    ['Admissions', '#admissions'],
  ]

  return (
    <div
      id="top"
      className="public-site min-h-screen overflow-hidden bg-[#faf8f2] text-[#202924]"
    >
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="bg-[#dce5b9] px-5 py-2.5 text-center text-[11px] font-semibold tracking-[0.02em] sm:text-xs"
      >
        Now welcoming new families for the upcoming school year
        <a
          href="#admissions"
          className="ml-1 underline underline-offset-4 hover:text-[#202924]"
        >
          Explore admissions <span aria-hidden="true">↗</span>
        </a>
      </motion.div>

      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: 'easeOut' }}
        className="relative z-30 border-b border-[#202924]/10 bg-[#faf8f2]"
      >
        <div className="mx-auto flex h-[82px] max-w-[1440px] items-center justify-between px-6 lg:px-12 xl:px-16">
          <Logo />
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-9 lg:flex"
          >
            {sectionLinks.map(([label, href]) => (
              <motion.a
                key={href}
                href={href}
                className="nav-link"
                whileHover={{ y: -2 }}
                transition={{ duration: 0.16 }}
              >
                {label}
              </motion.a>
            ))}
          </nav>
          <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
            <Link
              to="/signin"
              className="hidden items-center gap-3 rounded-full bg-[#253e36] px-5 py-3 text-[13px] font-semibold text-white transition hover:bg-[#3d6052] lg:inline-flex"
            >
              School portal <Arrow diagonal />
            </Link>
          </motion.div>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full border border-[#f3a077]/60 lg:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M5 5l14 14M19 5 5 19" />
              </svg>
            ) : (
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.nav
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: 'easeInOut' }}
              aria-label="Mobile navigation"
              className="absolute inset-x-0 top-full flex flex-col gap-1 overflow-hidden border-b border-[#f3a077]/40 bg-[#faf8f2] px-6 py-5 shadow-[0_18px_40px_rgba(32,41,36,.12)] lg:hidden"
            >
              {sectionLinks.map(([label, href]) => (
                <motion.a
                  key={href}
                  href={href}
                  onClick={closeMenu}
                  className="rounded-xl px-3 py-3 text-base font-medium transition hover:bg-[#dce5b9]"
                  whileHover={{ x: 4 }}
                >
                  {label}
                </motion.a>
              ))}
              <Link
                to="/signin"
                onClick={closeMenu}
                className="mt-2 rounded-full border border-[#f3a077]/60 px-5 py-3 text-center font-semibold"
              >
                Open school portal
              </Link>
              <a
                href="mailto:hello@littleoak.school?subject=School%20visit%20inquiry"
                onClick={closeMenu}
                className="mt-2 rounded-full bg-[#202924] px-5 py-3 text-center font-semibold text-white"
              >
                Come say hello
              </a>
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.header>

      <main>
        <section className="relative mx-auto grid max-w-[1440px] items-center gap-12 px-6 pt-13 pb-19 lg:min-h-[660px] lg:grid-cols-[.94fr_1.06fr] lg:gap-8 lg:px-12 lg:pt-14 lg:pb-24 xl:px-16">
          <motion.div
            className="relative z-10 max-w-[630px]"
            variants={staggerIn}
            initial="hidden"
            animate="visible"
          >
            <motion.div variants={fadeUp} className="mb-7 inline-flex items-center gap-2.5 text-[11px] font-bold tracking-[0.2em] text-[#202924] uppercase">
              <span className="h-px w-7 bg-[#253e36]" />
              A place to grow, together
            </motion.div>
            <motion.h1 variants={fadeUp} className="font-display text-[clamp(3.8rem,6.1vw,6.9rem)] leading-[0.97] tracking-[-0.065em]">
              A little wonder
              <br />
              goes a{' '}
              <span className="relative inline-block text-[#253e36] italic">
                long way.
                <svg
                  className="absolute -bottom-3 left-1 w-[95%] text-[#253e36]"
                  viewBox="0 0 350 18"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 14C102 0 236 0 347 11"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </motion.h1>
            <motion.p variants={fadeUp} className="mt-10 max-w-[480px] text-[16px] leading-[1.8] text-[#59625b] sm:text-[18px]">
              At Little Oak, we believe childhood is meant to be explored. A
              warm, inspiring school where curious minds grow and every child
              belongs.
            </motion.p>
            <motion.div variants={fadeUp} className="mt-9 flex flex-wrap items-center gap-5">
              <a
                href="#about"
                className="inline-flex items-center gap-5 rounded-full bg-[#253e36] px-6 py-4 text-[13px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#3d6052]"
              >
                Discover our school <Arrow />
              </a>
              <a
                href="#programs"
                className="text-[13px] font-semibold underline decoration-[#253e36] decoration-2 underline-offset-6 hover:text-[#202924]"
              >
                Explore programs
              </a>
            </motion.div>
            <motion.div variants={fadeUp} className="mt-15 flex items-center gap-4 border-t border-[#202924]/15 pt-6 sm:mt-16">
              <div className="flex -space-x-2.5" aria-hidden="true">
                <span className="avatar bg-[#dce5b9]">A</span>
                <span className="avatar bg-[#c7d8f3]">M</span>
                <span className="avatar bg-[#c7d8f3]">J</span>
              </div>
              <p className="text-[12px] leading-5 text-[#59625b]">
                <strong className="block text-[13px] text-[#202924]">
                  A community that feels like family
                </strong>
                Small moments. Big belonging.
              </p>
            </motion.div>
          </motion.div>
          <motion.div
            className="relative mx-auto w-full max-w-[660px] lg:ml-auto"
            initial={{ opacity: 0, scale: 0.97, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease: 'easeOut' }}
          >
            <div
              className="absolute -top-7 -right-5 hidden size-45 rounded-full border-[23px] border-[#e0e6d7] lg:block"
              aria-hidden="true"
            />
            <div className="relative aspect-[1.14] overflow-hidden rounded-[48%_48%_43%_43%/42%_42%_24%_24%] bg-[#e0e6d7] sm:aspect-[1.16]">
              <img
                src={photos.hero}
                alt="Children learning together in a classroom"
                className="size-full object-cover object-center"
                fetchPriority="high"
              />
            </div>
            <div className="absolute -bottom-9 -left-4 flex size-31 -rotate-12 flex-col items-center justify-center rounded-full bg-[#f3a077] text-center text-[#202924] shadow-[0_12px_25px_rgba(32,41,36,.12)] sm:-left-8 sm:size-38">
              <span className="font-display text-4xl leading-none italic sm:text-[42px]">
                grow
              </span>
              <span className="mt-1 text-[9px] font-bold tracking-[.16em] uppercase sm:text-[10px]">
                your own way
              </span>
            </div>
            <div className="absolute -right-2 -bottom-8 hidden rounded-2xl border border-[#f3a077]/40 bg-[#faf8f2] px-5 py-3.5 shadow-[0_12px_35px_rgba(37,62,54,.1)] sm:block">
              <span className="text-xs font-semibold">
                Here, every day is an adventure.
              </span>
              <span className="ml-3 text-[#253e36]">✳</span>
            </div>
          </motion.div>
        </section>

        <motion.section
          id="about"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="scroll-mt-8 bg-[#dce5b9] px-6 py-18 sm:py-23 lg:px-12 xl:px-16"
        >
          <div className="mx-auto grid max-w-[1312px] gap-11 lg:grid-cols-[.7fr_1.3fr] lg:gap-20">
            <div>
              <p className="eyebrow">The Little Oak difference</p>
              <motion.h2
                variants={headingReveal}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.55 }}
                className="font-display mt-4 max-w-[480px] text-[clamp(2.8rem,4vw,4.8rem)] leading-[1.07] tracking-[-.05em]"
              >
                Big hearts.
                <br />
                <em>Bright futures.</em>
              </motion.h2>
            </div>
            <div className="flex flex-col justify-end">
              <p className="max-w-[680px] text-[20px] leading-[1.65] text-[#59625b] sm:text-[24px]">
                Learning feels different when children are seen, heard, and free
                to be themselves. We make space for questions, creativity,
                friendships, and all the beautiful in-between.
              </p>
              <a
                href="#life"
                className="mt-7 inline-flex w-fit items-center gap-3 border-b border-[#202924] pb-1 text-[13px] font-bold transition hover:gap-5 hover:text-[#202924]"
              >
                Get to know us <Arrow diagonal />
              </a>
            </div>
          </div>
        </motion.section>

        <motion.section
          id="programs"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="scroll-mt-6 px-6 py-19 sm:py-25 lg:px-12 xl:px-16"
        >
          <div className="mx-auto max-w-[1312px]">
            <div className="mb-10 flex flex-col justify-between gap-5 sm:mb-12 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow">Where possibilities begin</p>
                <motion.h2
                  variants={headingReveal}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, amount: 0.55 }}
                  className="font-display mt-4 text-[clamp(2.8rem,4.5vw,5rem)] leading-[1.05] tracking-[-.055em]"
                >
                  Find their happy place.
                </motion.h2>
              </div>
              <p className="max-w-[330px] text-sm leading-7 text-[#59625b]">
                Thoughtfully designed experiences for every stage of their
                journey.
              </p>
            </div>
            <motion.div
              className="grid gap-4 md:grid-cols-3"
              variants={staggerIn}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
            >
              {programs.map((program) => (
                <motion.article
                  key={program.number}
                  variants={cardDrift}
                  whileHover={{ y: -5 }}
                  className="group flex min-h-[345px] flex-col rounded-[22px] p-7 sm:p-8"
                  style={{ backgroundColor: program.color }}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-[11px] font-bold tracking-[.16em]">
                      {program.number} / {program.ages}
                    </span>
                    <motion.span
                      variants={badgePop}
                      className="flex size-14 items-center justify-center rounded-full border border-[#f3a077]/50 bg-[#faf8f2]/70 font-display text-[36px] leading-none text-[#253e36] shadow-[0_8px_24px_rgba(37,62,54,.14)]"
                      aria-hidden="true"
                    >
                      {program.icon}
                    </motion.span>
                  </div>
                  <div className="mt-auto">
                    <h3 className="font-display text-[37px] leading-none tracking-[-.045em] sm:text-[40px]">
                      {program.name}
                    </h3>
                    <p className="mt-4 max-w-[310px] text-[14px] leading-[1.65] text-[#59625b]">
                      {program.description}
                    </p>
                    <motion.a
                      href={`mailto:hello@littleoak.school?subject=${encodeURIComponent(`Question about ${program.name}`)}`}
                      aria-label={`Ask about ${program.name}`}
                      whileHover={{ scale: 1.08, rotate: 5 }}
                      whileTap={{ scale: 0.94 }}
                      className="mt-7 inline-flex size-11 items-center justify-center rounded-full border border-[#f3a077]/70 bg-[#faf8f2]/30 transition group-hover:bg-[#202924] group-hover:text-white"
                    >
                      <Arrow diagonal />
                    </motion.a>
                  </div>
                </motion.article>
              ))}
            </motion.div>
          </div>
        </motion.section>

        <motion.section
          id="life"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="scroll-mt-6 bg-[#f3f4ef] px-6 py-19 sm:py-25 lg:px-12 xl:px-16"
        >
          <div className="mx-auto grid max-w-[1312px] items-center gap-12 lg:grid-cols-2 lg:gap-22">
            <motion.div
              variants={cardDrift}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
              className="relative grid grid-cols-2 items-end gap-4 pb-8"
            >
              <img
                src={photos.classroom}
                alt="Young children learning through play together"
                loading="lazy"
                className="aspect-[.8] w-full rounded-[120px_120px_20px_20px] object-cover"
              />
              <img
                src={photos.reading}
                alt="A child reading and exploring a book"
                loading="lazy"
                className="mb-9 aspect-[.8] w-full rounded-[20px_20px_120px_120px] object-cover"
              />
              <motion.div
                variants={badgePop}
                className="absolute right-[6%] bottom-0 flex size-25 items-center justify-center rounded-full border border-[#f3a077]/50 bg-[#f3a077] font-display text-6xl text-[#202924] shadow-[0_10px_28px_rgba(37,62,54,.18)]"
                aria-hidden="true"
              >
                ✳
              </motion.div>
            </motion.div>
            <div>
              <p className="eyebrow">More than a school</p>
              <motion.h2
                variants={headingReveal}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.55 }}
                className="font-display mt-4 text-[clamp(3rem,4.5vw,5.2rem)] leading-[1.04] tracking-[-.055em]"
              >
                Room to learn.
                <br />
                Space to <em className="text-[#253e36]">be.</em>
              </motion.h2>
              <p className="mt-7 max-w-[520px] text-[16px] leading-[1.8] text-[#59625b]">
                From muddy boots in the garden to bright ideas in the classroom,
                our days are full of purposeful play and real-world discovery.
                We nurture the whole child, not just the student.
              </p>
              <div className="mt-8 grid max-w-[500px] grid-cols-2 gap-5 border-t border-[#202924]/15 pt-7">
                <div>
                  <span className="font-display text-[34px] leading-none">
                    Curiosity
                  </span>
                  <p className="mt-2 text-xs leading-5 text-[#59625b]">
                    Questions are always welcome here.
                  </p>
                </div>
                <div>
                  <span className="font-display text-[34px] leading-none">
                    Connection
                  </span>
                  <p className="mt-2 text-xs leading-5 text-[#59625b]">
                    Everyone has a place to belong.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        <motion.section
          id="admissions"
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="scroll-mt-6 bg-[#253e36] px-6 py-18 text-white sm:py-23 lg:px-12 xl:px-16"
        >
          <div className="mx-auto grid max-w-[1312px] items-center gap-10 lg:grid-cols-[1fr_auto]">
            <div>
              <p className="text-[11px] font-bold tracking-[.2em] text-[#c8d8ad] uppercase">
                Join the Little Oak family
              </p>
              <motion.h2
                variants={headingReveal}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.55 }}
                className="font-display mt-4 text-[clamp(3rem,5vw,5.7rem)] leading-[1.02] tracking-[-.055em]"
              >
                Their next adventure
                <br />
                <em className="text-[#f3a077]">starts here.</em>
              </motion.h2>
              <p className="mt-6 max-w-[560px] text-[16px] leading-7 text-[#d2ded4]">
                The best way to get to know us is to come see for yourself. We
                would love to show you around and hear your story.
              </p>
            </div>
            <motion.a
              href="mailto:hello@littleoak.school?subject=Visit%20Little%20Oak"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex w-fit items-center gap-8 rounded-full border border-[#f3a077]/50 bg-[#faf8f2] px-7 py-5 text-[14px] font-bold text-[#202924] shadow-[0_10px_30px_rgba(243,160,119,.2)] transition hover:bg-[#dce5b9]"
            >
              Arrange a visit <Arrow diagonal />
            </motion.a>
          </div>
        </motion.section>
      </main>

      <footer className="bg-[#1c3029] px-6 py-11 text-white lg:px-12 xl:px-16">
        <div className="mx-auto flex max-w-[1312px] flex-col justify-between gap-10 md:flex-row md:items-start">
          <div>
            <Logo light />
            <p className="mt-5 max-w-[300px] text-[13px] leading-6 text-[#c8d8ad]">
              A little place for big beginnings.
              <br />
              Growing curious minds, together.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-16 gap-y-7 text-[13px]">
            <div className="flex flex-col gap-3">
              <span className="mb-1 text-[10px] font-bold tracking-[.18em] text-[#c8d8ad] uppercase">
                Explore
              </span>
              <a href="#about" className="hover:underline">
                Our approach
              </a>
              <a href="#programs" className="hover:underline">
                Programs
              </a>
              <a href="#life" className="hover:underline">
                Life at Little Oak
              </a>
            </div>
            <div className="flex flex-col gap-3">
              <span className="mb-1 text-[10px] font-bold tracking-[.18em] text-[#c8d8ad] uppercase">
                Say hello
              </span>
              <a
                href="mailto:hello@littleoak.school"
                className="hover:underline"
              >
                hello@littleoak.school
              </a>
              <a href="#admissions" className="hover:underline">
                Admissions
              </a>
              <Link to="/signin" className="hover:underline">
                School portal
              </Link>
            </div>
          </div>
        </div>
        <div className="mx-auto mt-12 flex max-w-[1312px] flex-col justify-between gap-2 border-t border-white/15 pt-5 text-[11px] text-[#c8d8ad] sm:flex-row">
          <span>
            © {new Date().getFullYear()} Little Oak School. Made for growing.
          </span>
          <a href="#top" className="hover:text-white">
            Back to top ↑
          </a>
        </div>
      </footer>
    </div>
  )
}
