import React from 'react';
import { FOOTER_DISCLAIMER } from '../constants/brand';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-12 pt-6 pb-8 text-center">
      <p className="text-base text-[#57534E] max-w-2xl mx-auto">
        {FOOTER_DISCLAIMER}
      </p>
    </footer>
  );
};
