import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { TradeWiseLogo } from '../Common/TradeWiseLogo';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="app-footer">
      <div className="footer-inner">
        <div className="footer-brand-col">
          <div className="brand-mark" style={{ marginBottom: 12 }}>
            <TradeWiseLogo size={30} />
            <span className="brand-title">TradeWise Pro</span>
          </div>
          <p className="footer-desc">
            Swing-trading analytics, transparent technical indicators, disciplined risk
            calculators, and simulated paper trading — built strictly for research and learning.
          </p>
        </div>

        <div className="footer-links-col">
          <div className="footer-heading">Markets &amp; Analysis</div>
          <Link to="/search">Company Search</Link>
          <Link to="/analysis">Live Stock Analysis</Link>
          <Link to="/chart">Candlestick Chart</Link>
          <Link to="/fundamentals">Company Fundamentals</Link>
        </div>

        <div className="footer-links-col">
          <div className="footer-heading">Planning &amp; Portfolio</div>
          <Link to="/calculators/position-sizing">Position Sizing</Link>
          <Link to="/calculators/risk-reward">Risk / Reward</Link>
          <Link to="/virtual-trading">Virtual Trading</Link>
          <Link to="/journal">Trading Journal</Link>
        </div>

        <div className="footer-links-col">
          <div className="footer-heading">Resources &amp; Legal</div>
          <Link to="/formulas">Formula Library</Link>
          <Link to="/learning">Learning Centre</Link>
          <Link to="/support">Help &amp; Support</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <Link to="/terms">Terms &amp; Risk Disclosures</Link>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {year} TradeWise Pro. All rights reserved.</span>
        <Link to="/terms" className="footer-legal-pill">
          <ShieldCheck size={13} color="var(--accent-primary)" />
          <span>Educational &amp; Paper Trading Only — View Terms &amp; Disclosures</span>
        </Link>
      </div>
    </footer>
  );
}
