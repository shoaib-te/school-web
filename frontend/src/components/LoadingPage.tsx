import { motion } from 'framer-motion'
import { MaterialIcon } from './MaterialIcon'

interface LoadingPageProps {
  message?: string
}

export function LoadingPage({ message = 'Getting everything ready for you' }: LoadingPageProps) {
  return (
    <main
      className="relative grid min-h-screen overflow-hidden bg-[#faf8f2] px-5 py-12 text-[#202924]"
      role="status"
      aria-live="polite"
      aria-label="Loading school portal"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-36 -top-40 h-[28rem] w-[28rem] rounded-full bg-[#e0e6d7]/70 blur-3xl" />
        <div className="absolute -bottom-48 -right-36 h-[34rem] w-[34rem] rounded-full bg-[#f3a077]/30 blur-3xl" />
        <div className="absolute left-[12%] top-[20%] h-2 w-2 rounded-full bg-[#253e36]/60" />
        <div className="absolute right-[16%] top-[25%] h-3 w-3 rounded-full bg-[#f3a077]/70" />
        <div className="absolute bottom-[18%] left-[22%] h-2.5 w-2.5 rounded-full bg-[#253e36]/40" />
      </div>

      <div className="relative z-10 m-auto w-full max-w-lg">
        <motion.section
          className="rounded-[2rem] border border-[#e0e6d7]/80 bg-white/75 px-7 py-10 text-center shadow-[0_28px_90px_-42px_rgba(37,62,54,.25)] backdrop-blur-xl sm:px-12 sm:py-14"
          initial={{ opacity: 0, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
        >
          <div className="mx-auto mb-7 flex w-fit items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#202924] text-white shadow-lg shadow-[#253e36]/20">
              <MaterialIcon className="text-[22px]" >park</MaterialIcon>
            </span>
            <span className="text-left">
              <span className="block font-display text-lg font-semibold leading-tight tracking-[-.03em] text-[#202924]">
                Little Oak
              </span>
              <span className="mt-0.5 block text-[9px] font-bold uppercase tracking-[.2em] text-[#59625b]">
                School portal
              </span>
            </span>
          </div>

          <div className="relative mx-auto mb-8 grid h-28 w-28 place-items-center">
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-[#e0e6d7]"
              animate={{ rotate: 360 }}
              transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
            >
              <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#253e36] shadow-[0_0_0_5px_rgba(37,62,54,.12)]" />
            </motion.span>
            <motion.span
              aria-hidden="true"
              className="absolute inset-2 rounded-full border border-dashed border-[#f3a077]"
              animate={{ rotate: -360 }}
              transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
            />
            <motion.span
              className="grid h-[4.25rem] w-[4.25rem] place-items-center rounded-[1.4rem] bg-[#dce5b9] text-[#202924]"
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
            >
              <MaterialIcon className="text-[34px]">eco</MaterialIcon>
            </motion.span>
          </div>

          <p className="eyebrow mb-3">A moment, please</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-.045em] text-[#202924] sm:text-[2.6rem]">
            Making room to grow.
          </h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-[#59625b]">
            {message}
          </p>

          <div
            aria-hidden="true"
            className="mx-auto mt-8 h-1 w-44 overflow-hidden rounded-full bg-[#e0e6d7]"
          >
            <motion.span
              className="block h-full w-2/5 rounded-full bg-gradient-to-r from-[#f3a077] via-[#253e36] to-[#202924]"
              animate={{ x: ['-110%', '250%'] }}
              transition={{ duration: 1.65, repeat: Infinity, ease: 'easeInOut' }}
            />
          </div>

          <p className="mt-7 text-[10px] font-semibold tracking-[.16em] text-[#9aa396]">
            YOUR SCHOOL DAY, ALL IN ONE PLACE
          </p>
        </motion.section>
        <p className="relative mt-6 text-center text-[10px] text-[#9aa396]">
          © {new Date().getFullYear()} Little Oak School
        </p>
      </div>
    </main>
  )
}
