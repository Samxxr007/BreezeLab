// BreezeLab 2.0 – Mathematical Methodology & Academic Limitations

import React from 'react';
import { BookOpen, Cpu, Globe, ShieldAlert, Radio } from 'lucide-react';

export const MathematicsPage: React.FC = () => {
  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-8 text-xs">
      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#35C8CF] flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" /> Applied Mathematics (UBA0611)
        </div>
        <h1 className="text-xl font-bold text-[#EAF1F7]">Mathematical Theory, Projection & Monitoring Methodology</h1>
        <p className="text-[#8292A6] leading-relaxed">
          BreezeLab 2.0 couples a georeferenced metric coordinate projection (UTM via proj4) with an explicit conservative finite-difference PDE solver, vector calculus field operators, and multi-criteria monitoring placement optimization.
        </p>
      </div>

      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#EAF1F7] flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#17B897]" /> 1. Governing Conservative Advection–Diffusion–Decay PDE
        </h2>
        <div className="p-3 bg-[#182536] border border-[#25364C] rounded font-mono text-[#35C8CF] text-center">
          ∂C/∂t + ∇·(u C) = ∇·(D ∇C) + S(x,y,t) − λ C
        </div>
        <p className="text-[#8292A6] leading-relaxed">
          Concentration C(x,y,t) is expressed in surface mass density (µg/m²), emission rate S in µg/s (divided by cell area Δx·Δy), wind u = (u_x, u_y) in m/s, turbulent eddy diffusivity D in m²/s, and optional first-order removal λ in s⁻¹.
        </p>
        <div className="p-3 bg-[#182536] border border-[#F2DF54]/30 rounded font-mono text-[#F2DF54] text-center">
          Combined Stability: Δt · ( max|u_x|/Δx + max|u_y|/Δy + 2D·(1/Δx² + 1/Δy²) + λ ) ≤ 1.0
        </div>
      </div>

      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#EAF1F7] flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#35C8CF]" /> 2. Local UTM Metric Projection
        </h2>
        <p className="text-[#8292A6] leading-relaxed">
          Finite-difference derivatives are never computed in degrees of latitude/longitude. The geographic domain center (lat, lng) determines the local UTM zone, projecting all bounds, sources, and grid spacings (Δx, Δy) into metres before numerical integration, then mapping concentration matrices back to WGS84 coordinates for MapLibre visualization.
        </p>
      </div>

      <div className="bg-[#111C2C] border border-[#25364C] rounded-lg p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#EAF1F7] flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#17B897]" /> 3. Monitoring Station Optimization Formulation
        </h2>
        <div className="p-3 bg-[#182536] border border-[#25364C] rounded font-mono text-[#17B897] text-center">
          S_i = w_c·Ĉ_i + w_g·|∇Ĉ|_i + w_r·R̂_i + w_u·Ĝ_i  subject to d(s_a, s_b) ≥ d_min
        </div>
        <p className="text-[#8292A6] leading-relaxed">
          Candidates are scored across normalized concentration, gradient magnitude |∇C|, sensitive receptor proximity, and existing CPCB/OpenAQ network coverage gap, then selected via greedy maximum-coverage subject to minimum separation d_min and budget limits.
        </p>
      </div>

      <div className="bg-[#182536] border border-[#F2DF54]/30 rounded-lg p-4 space-y-1 text-[#8292A6]">
        <div className="font-bold text-[#F2DF54] flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4" /> Academic Integrity & Limitations
        </div>
        <p className="leading-relaxed">
          BreezeLab 2.0 is an educational exploratory modelling system—not a certified regulatory 3-D dispersion model (e.g., AERMOD/WRF-Chem). It does not model 3-D building wakes, complex terrain aerodynamics, or full atmospheric photochemistry.
        </p>
      </div>
    </div>
  );
};
