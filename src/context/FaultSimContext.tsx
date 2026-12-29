import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSimulatedFault, registerFaultListener, setSimulatedFault } from '../api/client';
import type { SimulatedFault } from '../types/ams';

interface FaultSimContextValue {
  activeFault: SimulatedFault;
  setFault: (fault: SimulatedFault, oneShot?: boolean) => void;
  clearFault: () => void;
}

const FaultSimContext = createContext<FaultSimContextValue | null>(null);

export function FaultSimProvider({ children }: { children: ReactNode }) {
  const [activeFault, setActiveFault] = useState<SimulatedFault>(() => getSimulatedFault());

  useEffect(() => {
    registerFaultListener((f) => setActiveFault(f));
    return () => registerFaultListener(null);
  }, []);

  const setFault = (fault: SimulatedFault, oneShot = false) => {
    setSimulatedFault(fault, oneShot);
    setActiveFault(fault);
  };

  const clearFault = () => setFault('none', false);

  return (
    <FaultSimContext.Provider value={{ activeFault, setFault, clearFault }}>
      {children}
    </FaultSimContext.Provider>
  );
}

export function useFaultSim() {
  const ctx = useContext(FaultSimContext);
  if (!ctx) throw new Error('useFaultSim must be used inside FaultSimProvider');
  return ctx;
}
