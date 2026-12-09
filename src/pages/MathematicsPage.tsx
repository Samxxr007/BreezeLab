// BreezeLab 2.0 – Mathematical Methodology & Academic Limitations

import React from 'react';
import { BookOpen, Cpu, Globe, ShieldAlert, Radio } from 'lucide-react';

export const MathematicsPage: React.FC = () => {
  return (
    <div className="space-y-4 w-full min-w-0 pb-8 text-sm">
      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-5 space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#235E86] flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" /> Applied Mathematics (UBA0611)
        </div>
        <h1 className="text-xl font-bold text-[#182B35]">Mathematical Theory, Projection & Monitoring Methodology</h1>
        <p className="text-[#526570] leading-relaxed">
          BreezeLab 2.0 couples a georeferenced metric coordinate projection (UTM via proj4) with an explicit conservative finite-difference PDE solver, vector calculus field operators, and multi-criteria monitoring placement optimization.
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#182B35] flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#276B58]" /> 1. Governing Conservative Advection–Diffusion–Decay PDE
        </h2>
        <div className="p-3 bg-[#F0F4F5] border border-[#D4DDE1] rounded font-mono text-[#235E86] text-center">
          ∂C/∂t + ∇·(u C) = ∇·(D ∇C) + S(x,y,t) − λ C
        </div>
        <p className="text-[#526570] leading-relaxed">
          Concentration C(x,y,t) is expressed in surface mass density (µg/m²), emission rate S in µg/s (divided by cell area Δx·Δy), wind u = (u_x, u_y) in m/s, turbulent eddy diffusivity D in m²/s, and optional first-order removal λ in s⁻¹.
        </p>
        <div className="p-3 bg-[#F0F4F5] border border-[#8A610B]/30 rounded font-mono text-[#8A610B] text-center">
          Combined Stability: Δt · ( max|u_x|/Δx + max|u_y|/Δy + 2D·(1/Δx² + 1/Δy²) + λ ) ≤ 1.0
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#182B35] flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#235E86]" /> 2. Local UTM Metric Projection
        </h2>
        <p className="text-[#526570] leading-relaxed">
          Finite-difference derivatives are never computed in degrees of latitude/longitude. The geographic domain center (lat, lng) determines the local UTM zone, projecting all bounds, sources, and grid spacings (Δx, Δy) into metres before numerical integration, then mapping concentration matrices back to WGS84 coordinates for MapLibre visualization.
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D4DDE1] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#182B35] flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#276B58]" /> 3. Monitoring Station Optimization Formulation
        </h2>
        <div className="p-3 bg-[#F0F4F5] border border-[#D4DDE1] rounded font-mono text-[#276B58] text-center">
          S_i = w_c·Ĉ_i + w_g·|∇Ĉ|_i + w_r·R̂_i + w_u·Ĝ_i  subject to d(s_a, s_b) ≥ d_min
        </div>
        <p className="text-[#526570] leading-relaxed">
          Candidates are scored across normalized concentration, gradient magnitude |∇C|, sensitive receptor proximity, and existing CPCB/OpenAQ network coverage gap, then selected via greedy maximum-coverage subject to minimum separation d_min and budget limits.
        </p>
      </div>

      <div className="bg-[#F0F4F5] border border-[#8A610B]/30 rounded-lg p-4 space-y-1 text-[#526570]">
        <div className="font-bold text-[#8A610B] flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4" /> Academic Integrity & Limitations
        </div>
        <p className="leading-relaxed">
          BreezeLab 2.0 is an educational exploratory modelling system—not a certified regulatory 3-D dispersion model (e.g., AERMOD/WRF-Chem). It does not model 3-D building wakes, complex terrain aerodynamics, or full atmospheric photochemistry.
        </p>
      </div>
    </div>
  );
};

