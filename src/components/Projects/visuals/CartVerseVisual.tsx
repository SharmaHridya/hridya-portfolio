import { AnimatePresence, motion } from 'framer-motion'
import { Lock, RotateCcw, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { Frame } from './Frame'

// Each product is drawn as a small line figure (48×48) rather than a coloured swatch.
const PRODUCTS = [
  { name: 'Desk lamp', price: 1299, stock: 3, drawing: 'M14 40h20M24 40V30l-8-12M16 18l9-7M22 8l10 8-6 4z' },
  { name: 'Notebook set', price: 349, stock: 2, drawing: 'M15 9h20v30H15zM19 9v30M23 17h8M23 22h8M12 13h5M12 20h5M12 27h5M12 34h5' },
  { name: 'Headphones', price: 2499, stock: 1, drawing: 'M11 30v-6a13 13 0 0 1 26 0v6M9 28h6v12H9zM33 28h6v12h-6z' },
]

/** A playable miniature storefront: adding the last unit shows the stock lock CartVerse relies on. */
export function CartVerseVisual() {
  const [stock, setStock] = useState(PRODUCTS.map((p) => p.stock))
  const [cart, setCart] = useState(0)
  const [toast, setToast] = useState<string | null>(null)

  const add = (i: number) => {
    if (stock[i] === 0) {
      setToast(`${PRODUCTS[i].name}: sold out. The row was locked, so no one oversold it.`)
      return
    }
    setStock((s) => s.map((v, k) => (k === i ? v - 1 : v)))
    setCart((c) => c + 1)
    setToast(stock[i] === 1 ? `Last ${PRODUCTS[i].name.toLowerCase()} reserved with SELECT … FOR UPDATE` : null)
  }

  const reset = () => {
    setStock(PRODUCTS.map((p) => p.stock))
    setCart(0)
    setToast(null)
  }

  return (
    <Frame title="cartverse · storefront" note="Try it">
      <div className="flex h-full flex-col p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <span className="text-lg font-medium tracking-tight">
            Cart<span className="text-muted">Verse</span>
          </span>
          <div className="flex items-center gap-3">
            <button onClick={reset} className="p-1 text-muted transition-colors hover:text-ink" aria-label="Reset demo store">
              <RotateCcw className="size-3.5" aria-hidden />
            </button>
            <span className="flex items-center gap-1.5 border-l border-line pl-3 text-ink" aria-label={`${cart} items in cart`}>
              <ShoppingBag className="size-4" strokeWidth={1.5} aria-hidden />
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={cart}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="font-mono text-[0.68rem] tabular-nums"
                >
                  {cart}
                </motion.span>
              </AnimatePresence>
            </span>
          </div>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-3 border-y border-line">
          {PRODUCTS.map((p, i) => (
            <div key={p.name} className="flex min-h-0 flex-col border-line p-2.5 [&:not(:first-child)]:border-l">
              <div className="relative grid min-h-16 flex-1 place-items-center">
                <svg viewBox="0 0 48 48" className={`h-[60%] max-h-24 ${stock[i] === 0 ? 'text-muted/40' : 'text-ink/70'}`} fill="none" stroke="currentColor" strokeWidth={1.1} strokeLinejoin="round" aria-hidden>
                  <path d={p.drawing} />
                </svg>
                {stock[i] === 0 && <span className="absolute inset-x-0 bottom-1 text-center font-mono text-[0.6rem] text-accent">Sold out</span>}
              </div>
              <p className="mt-2 truncate text-[0.72rem] font-medium">{p.name}</p>
              <p className="font-mono text-[0.65rem] text-muted">₹{p.price.toLocaleString('en-IN')}</p>
              <div className="mt-auto flex items-center justify-between pt-2">
                <span className={`font-mono text-[0.6rem] ${stock[i] <= 1 ? 'text-accent' : 'text-muted'}`}>
                  {stock[i] === 0 ? '0 left' : `${stock[i]} left`}
                </span>
                <button
                  onClick={() => add(i)}
                  className="rounded-sm border border-line px-2 py-0.5 text-[0.65rem] text-ink transition-colors hover:border-ink/60"
                  aria-label={`Add ${p.name} to cart`}
                >
                  Add
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 h-8" aria-live="polite">
          <AnimatePresence mode="wait">
            {toast && (
              <motion.p
                key={toast}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
                className="flex items-center gap-1.5 font-mono text-[0.65rem] text-cobalt-deep"
              >
                <Lock className="size-3 shrink-0" aria-hidden /> {toast}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Frame>
  )
}
