'use client';

import { useState } from 'react';

const FAQ_ITEMS = [
  {
    question: 'How does SocioSmart ensure our society data is private?',
    answer:
      'SocioSmart utilizes multi-tenant architecture with strict database-level separation (society_id). A resident or committee member from one society can never see records or financial accounts from another society.',
  },
  {
    question:
      'Can we customize the portal with our society name and branding?',
    answer:
      'Yes! While SocioSmart is the underlying platform software brand, every customer society has their own custom dashboard displaying their official society legal name, logo, address, and contact numbers.',
  },
  {
    question:
      'How does the Block Chairman role work in multi-wing societies?',
    answer:
      'Block Chairmen are elected or appointed resident representatives who receive a dedicated, privacy-isolated portal. They can view occupancy, flat records, maintenance collections, and open complaints strictly within their assigned block or wing.',
  },
  {
    question: 'Can we try SocioSmart before purchasing?',
    answer:
      'Yes! Click "Request a Demo" or explore our live demo page to preview the 4 dedicated roles: Super Admin, Society Admin, Chairman, and Member.',
  },
];

export function FaqAccordion() {
  const [activeIndex, setActiveIndex] = useState<number>(0);

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-2.5">
      {FAQ_ITEMS.map((item, index) => {
        const isOpen = activeIndex === index;
        return (
          <div
            key={item.question}
            className="overflow-hidden rounded-md border border-slate-200 bg-white"
          >
            <button
              type="button"
              onClick={() => setActiveIndex(isOpen ? -1 : index)}
              className="flex w-full items-center justify-between px-[18px] py-[14px] text-left text-[0.9rem] font-semibold text-slate-800"
            >
              <span>{item.question}</span>
              <span className="ml-4 shrink-0 text-slate-500">
                {isOpen ? (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                ) : (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                )}
              </span>
            </button>
            {isOpen && (
              <div className="px-[18px] pb-[14px] text-[0.84rem] leading-[1.5] text-slate-500">
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
