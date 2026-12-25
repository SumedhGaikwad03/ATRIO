import { AnimatePresence, motion } from "framer-motion";
import "../../styles/modal.css";

export interface BetaModalProps {
  show: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

function BetaModal({ show, onClose, onConfirm }: BetaModalProps) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="atrio-beta-backdrop"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.92, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, y: 20 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="atrio-beta-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="atrio-modal-stripe-warm" />

            <div className="p-8">
              <div className="flex items-start justify-between mb-5">
                <div>
                  <h2
                    style={{ fontFamily: "'Playfair Display',serif" }}
                    className="text-[22px] font-bold text-amber-800 mb-1"
                  >
                    Welcome to Atrio
                  </h2>
                  <p className="text-[10px] text-orange-500 font-semibold uppercase tracking-widest">
                    Early Access
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close beta notice"
                  onClick={onClose}
                  className="text-[9px] font-bold tracking-widest px-2 py-0.5 rounded-full border-0 bg-orange-500 text-white cursor-pointer uppercase"
                >
                  BETA
                </button>
              </div>

              <p className="text-[13px] text-stone-600 leading-relaxed mb-2.5">
                You're using an early version of Atrio. Create rooms,
                collaborate in real‑time, and manage notes together inside
                shared spaces.
              </p>
              <p className="text-[13px] text-stone-400 leading-relaxed mb-5">
                We're actively improving the experience. If something feels off,
                that insight helps shape the product.
              </p>

              <div className="p-4 rounded-[14px] bg-[#fef9e7] border border-[#fde68a] mb-5">
                <p className="text-[11px] font-bold text-amber-800 mb-2.5 uppercase tracking-wider">
                  Feedback &amp; suggestions
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href="mailto:SumedhGaikwad.dev@gmail.com"
                    className="atrio-beta-link"
                  >
                    ✉ SumedhGaikwad.dev@gmail.com
                  </a>
                  <a
                    href="https://www.linkedin.com/in/sumedh-gaikwad-8b95292a6"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="atrio-beta-link"
                  >
                    🔗 LinkedIn
                  </a>
                </div>
              </div>

              <button type="button" onClick={onConfirm} className="atrio-beta-cta">
                Got it, let's go →
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default BetaModal;
