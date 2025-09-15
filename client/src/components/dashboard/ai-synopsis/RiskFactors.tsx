import { AlertTriangle } from 'lucide-react';

interface RiskFactorsProps {
  factors: string[];
}

export const RiskFactors = ({ factors }: RiskFactorsProps) => (
  <div className="bg-red-50 rounded-lg p-4 border border-red-200">
    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
      <AlertTriangle className="h-4 w-4 text-red-600" />
      Risk Factors
    </h4>
    
    {factors?.length > 0 ? (
      <ul className="space-y-2">
        {factors.map((factor, index) => (
          <li key={index} className="flex items-start gap-2 text-sm">
            <span className="text-red-600 font-bold text-xs mt-1">•</span>
            <span className="text-gray-700">{factor}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-sm text-gray-600">No significant risk factors identified.</p>
    )}
  </div>
);