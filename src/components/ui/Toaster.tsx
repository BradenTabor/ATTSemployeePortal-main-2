import { Toaster as SonnerToaster } from 'sonner';

/** CANOPY notifications: framed dark chrome, semantic signals, readable copy. */
export function Toaster() {
  return (
    <>
      <style>{`
        [data-sonner-toaster] {
          --width: min(400px, calc(100vw - 40px));
          --gap: 10px;
          z-index: 999999 !important;
        }

        [data-sonner-toast] {
          position: absolute;
          gap: 12px !important;
          padding: 16px 56px 16px 16px !important;
          border: 1px solid var(--line-dark) !important;
          border-radius: 0 !important;
          background: var(--surface-1) !important;
          color: var(--bone) !important;
          box-shadow: none !important;
          font-family: var(--font-body) !important;
          overflow-wrap: anywhere;
        }

        /* Two L-shaped edges per pseudo-element make the four frame ticks. */
        [data-sonner-toast]::before,
        [data-sonner-toast]::after {
          content: '';
          position: absolute;
          left: -1px;
          right: -1px;
          height: 8px;
          border-left: 1px solid var(--bone-3);
          border-right: 1px solid var(--bone-3);
          pointer-events: none;
        }
        [data-sonner-toast]::before {
          top: -1px;
          border-top: 1px solid var(--bone-3);
          clip-path: polygon(0 0, 8px 0, 8px 1px, calc(100% - 8px) 1px, calc(100% - 8px) 0, 100% 0, 100% 100%, calc(100% - 1px) 100%, calc(100% - 1px) 1px, 1px 1px, 1px 100%, 0 100%);
        }
        [data-sonner-toast]::after {
          bottom: -1px;
          border-bottom: 1px solid var(--bone-3);
          clip-path: polygon(0 0, 1px 0, 1px calc(100% - 1px), calc(100% - 1px) calc(100% - 1px), calc(100% - 1px) 0, 100% 0, 100% 100%, calc(100% - 8px) 100%, calc(100% - 8px) calc(100% - 1px), 8px calc(100% - 1px), 8px 100%, 0 100%);
        }

        /* With actions, give the copy its own full row so words never break. */
        [data-sonner-toast]:has([data-button]) {
          flex-wrap: wrap !important;
        }
        [data-sonner-toast]:has([data-button]) [data-content] {
          flex: 1 1 calc(100% - 44px);
          padding-right: 36px;
        }
        [data-sonner-toast]:has([data-button]) [data-button] {
          margin-left: 0 !important;
          flex: 1 1 0;
          justify-content: center;
        }

        [data-sonner-toast] [data-content] {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 4px !important;
        }
        [data-sonner-toast] [data-title] {
          font-size: 15px !important;
          font-weight: 600 !important;
          line-height: 1.4 !important;
          color: var(--bone) !important;
        }
        [data-sonner-toast] [data-description] {
          font-size: 14px !important;
          line-height: 1.5 !important;
          color: var(--bone-2) !important;
        }
        [data-sonner-toast] [data-icon] {
          flex-shrink: 0;
          color: var(--bone-2) !important;
        }
        [data-sonner-toast][data-type="success"] [data-icon] {
          width: 8px;
          height: 8px;
          margin: 6px;
          border-radius: 50%;
          background: var(--verdant);
        }
        [data-sonner-toast][data-type="success"] [data-icon] svg {
          display: none;
        }
        [data-sonner-toast][data-type="error"] {
          border-color: var(--danger) !important;
        }
        [data-sonner-toast][data-type="error"] [data-icon] {
          color: var(--danger) !important;
        }
        [data-sonner-toast][data-type="warning"] [data-icon] {
          color: var(--amber) !important;
        }
        [data-sonner-toast][data-type="info"] [data-icon] {
          color: var(--blueprint) !important;
        }

        [data-sonner-toast] [data-close-button] {
          position: absolute !important;
          top: 0 !important;
          right: 0 !important;
          left: auto !important;
          transform: none !important;
          width: 44px !important;
          height: 44px !important;
          min-width: 44px !important;
          min-height: 44px !important;
          border: none !important;
          border-left: 1px solid var(--line-dark) !important;
          border-bottom: 1px solid var(--line-dark) !important;
          border-radius: 0 !important;
          background: var(--surface-1) !important;
          color: var(--bone-2) !important;
          opacity: 1 !important;
        }
        [data-sonner-toast] [data-close-button]:hover {
          background: var(--surface-3) !important;
          color: var(--bone) !important;
        }

        [data-sonner-toast] [data-button] {
          min-height: 44px !important;
          height: auto !important;
          padding: 10px 12px !important;
          border: 1px solid var(--ember) !important;
          border-radius: 0 !important;
          background: var(--ember) !important;
          color: var(--void) !important;
          font-family: var(--font-mono) !important;
          font-size: 11px !important;
          line-height: 1.4 !important;
          white-space: normal !important;
        }
        [data-sonner-toast] [data-button]:hover {
          background: #FF5A1F !important;
        }
        [data-sonner-toast] [data-cancel] {
          border-color: var(--line-dark) !important;
          background: var(--surface-2) !important;
          color: var(--bone) !important;
        }
        [data-sonner-toast] [data-cancel]:hover {
          background: var(--surface-3) !important;
        }
        [data-sonner-toast] button:focus-visible {
          outline: 2px solid var(--ember) !important;
          outline-offset: -3px !important;
        }
        [data-sonner-toast] button:disabled {
          border-style: dashed !important;
          background: var(--surface-1) !important;
          color: var(--bone-3) !important;
          cursor: not-allowed;
        }
        [data-sonner-toast] [data-progress] {
          height: 2px !important;
          border-radius: 0 !important;
          background: var(--line-dark) !important;
        }
        [data-sonner-toast] [data-progress]::after {
          background: var(--bone-2) !important;
        }

        @media (max-width: 640px) {
          [data-sonner-toaster][data-x-position="right"] {
            left: 20px !important;
            right: 20px !important;
            top: max(20px, env(safe-area-inset-top, 0px)) !important;
            bottom: auto !important;
            width: calc(100vw - 40px) !important;
          }
          [data-sonner-toast] {
            flex-wrap: wrap;
          }
          [data-sonner-toast][data-y-position="bottom"] {
            top: 0 !important;
            bottom: auto !important;
            --lift: 1 !important;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          [data-sonner-toaster],
          [data-sonner-toast],
          [data-sonner-toast] * {
            animation: none !important;
            transition: opacity 0.15s ease !important;
          }
          [data-sonner-toast] {
            position: relative !important;
            transform: none !important;
          }
          [data-sonner-toaster] {
            display: flex;
            flex-direction: column;
            gap: 10px;
          }
          [data-sonner-toast][data-visible="false"] {
            display: none !important;
          }
          [data-sonner-toast] [data-sonner-loader] {
            display: none !important;
          }
          [data-sonner-toast][data-type="loading"] [data-icon]::after {
            content: '…';
            font-family: var(--font-mono);
          }
        }
      `}</style>
      <SonnerToaster
        position="bottom-right"
        offset={16}
        gap={10}
        visibleToasts={4}
        closeButton
        duration={4500}
        toastOptions={{
          className: 'premium-toast',
        }}
      />
    </>
  );
}
