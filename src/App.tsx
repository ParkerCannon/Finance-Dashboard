import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { FinanceProvider } from './contexts/FinanceProvider'
import { Calculators } from './pages/Calculators'
import { Dashboard } from './pages/Dashboard'
import { EmergencyFund } from './pages/EmergencyFund'
import { Expenses } from './pages/Expenses'
import { Fx } from './pages/Fx'
import { Income } from './pages/Income'
import { Settings } from './pages/Settings'
import { CompoundInterestCalculator } from './pages/calculators/CompoundInterestCalculator'
import { DiscretionarySavingsCalculator } from './pages/calculators/DiscretionarySavingsCalculator'
import { LoanCalculator } from './pages/calculators/LoanCalculator'
import { MortgageCalculator } from './pages/calculators/MortgageCalculator'

export default function App() {
  return (
    <FinanceProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="income" element={<Income />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="emergency-fund" element={<EmergencyFund />} />
            <Route path="calculators" element={<Calculators />} />
            <Route path="calculators/mortgage" element={<MortgageCalculator />} />
            <Route path="calculators/loan" element={<LoanCalculator />} />
            <Route path="calculators/compound-interest" element={<CompoundInterestCalculator />} />
            <Route path="calculators/discretionary-savings" element={<DiscretionarySavingsCalculator />} />
            <Route path="calculators/hourly-income" element={<Navigate to="/income#hourly-income" replace />} />
            <Route path="fx" element={<Fx />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </FinanceProvider>
  )
}
