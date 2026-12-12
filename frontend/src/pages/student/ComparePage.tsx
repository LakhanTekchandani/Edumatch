import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { api, errorMessage } from '../../services/api';
import { Institute } from '../../types';
import { StarRating } from '../../components/common/StarRating';
import { EmptyState } from '../../components/common/EmptyState';
import { Scale, Trash2, Plus } from 'lucide-react';

export const ComparePage: React.FC = () => {
  const { compareList, toggleCompare, clearCompare } = useApp();
  const [comparedInstitutes, setComparedInstitutes] = useState<Institute[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all(compareList.map(id => api.getInstituteById(id))).then(list => {
      if (active) setComparedInstitutes(list.filter((item): item is Institute => !!item));
    }).catch(error => {
      if (active) setLoadError(errorMessage(error));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [compareList]);

  return (
    <div className="min-h-screen bg-[#fafaf7] text-[#0f1a0f] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e3e3df] pb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-[#0f1a0f] flex items-center gap-2">
              <Scale className="w-6 h-6 text-[#128C7E]" /> Side-by-Side Institute Comparison
            </h1>
            <p className="text-xs text-[#737373] mt-1">
              Comparing {comparedInstitutes.length} of 5 maximum institutes across structured dimensions.
            </p>
          </div>

          {comparedInstitutes.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                onClick={clearCompare}
                className="px-3 py-1.5 rounded-xl border border-[#e3e3df] text-[#737373] hover:text-[#0f1a0f] hover:bg-[#f3f3ef] text-xs font-semibold transition-colors"
              >
                Clear All
              </button>
              <Link
                to="/student/shortlist"
                className="px-4 py-2 bg-[#128C7E] hover:bg-[#075E54] text-white rounded-xl text-xs font-semibold flex items-center gap-1 shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" /> Select More Institutes
              </Link>
            </div>
          )}
        </div>

        {loadError ? <p role="alert" className="text-rose-700">{loadError}</p> : loading ? <p role="status">Loading comparison…</p> : comparedInstitutes.length < 2 ? (
          <EmptyState
            icon={Scale}
            title="Select at least two institutes."
            description="Select two to five saved institutes from your shortlist."
            actionLabel="Open shortlist"
            onAction={() => window.location.href = '/student/shortlist'}
          />
        ) : (
          <div className="bg-white border border-[#e3e3df] rounded-3xl p-6 shadow-sm overflow-x-auto">
            
            {/* COMPARISON MATRIX TABLE */}
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              
              {/* Table Header: Institute Names */}
              <thead>
                <tr className="border-b border-[#e3e3df]">
                  <th className="py-4 px-4 w-52 text-[#737373] font-bold uppercase text-[10px] tracking-wider bg-[#f3f3ef] rounded-l-xl">
                    Attribute
                  </th>
                  {comparedInstitutes.map((inst) => (
                    <th key={inst.id} className="py-4 px-4 min-w-[220px] align-top bg-[#f3f3ef]/50 border-l border-[#e3e3df]">
                      <div className="space-y-2">
                        <div className="flex justify-between items-start">
                          <Link to={`/institutes/${inst.id}`} className="font-bold text-[#0f1a0f] text-sm hover:text-[#128C7E] line-clamp-1">
                            {inst.name}
                          </Link>
                          <button onClick={() => toggleCompare(inst.id)} className="text-[#737373] hover:text-rose-600">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="text-[11px] text-[#737373]">{inst.location.city}, {inst.location.state}</div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#e3e3df]">
                
                {/* 1. Overall Rating */}
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#2d4a2d] bg-[#f3f3ef]/40">Overall Rating</td>
                  {comparedInstitutes.map((inst) => (
                    <td key={inst.id} className="py-3 px-4 border-l border-[#e3e3df]">
                      {inst.overallRating ? (
                        <StarRating rating={inst.overallRating} reviewCount={inst.reviewCount} size="sm" />
                      ) : (
                        <span className="text-[#737373] italic">No reviews yet</span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* 2. Approx Course Fees */}
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#2d4a2d] bg-[#f3f3ef]/40">Approximate Fee</td>
                  {comparedInstitutes.map((inst) => (
                    <td key={inst.id} className="py-3 px-4 border-l border-[#e3e3df] font-mono font-bold text-[#1a7a45]">
                      {inst.courses.some(course => course.approxFee !== null)
                        ? inst.courses.filter(course => course.approxFee !== null).map(course => `₹${course.approxFee?.toLocaleString('en-IN')}`).join(', ')
                        : 'Not provided'}
                    </td>
                  ))}
                </tr>

                {/* 3. Learning Mode */}
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#2d4a2d] bg-[#f3f3ef]/40">Classroom Mode</td>
                  {comparedInstitutes.map((inst) => (
                    <td key={inst.id} className="py-3 px-4 border-l border-[#e3e3df] text-[#0f1a0f]">
                      {inst.mode}
                    </td>
                  ))}
                </tr>

                <tr>
                  <th scope="row" className="py-3 px-4 text-left bg-[#f3f3ef]/40">Courses and exams</th>
                  {comparedInstitutes.map(inst => <td key={inst.id} className="py-3 px-4 border-l border-[#e3e3df]">
                    {inst.courses.map(course => `${course.courseName} (${course.examCategory})`).join(', ') || 'Not provided'}
                  </td>)}
                </tr>
                {([
                  ['facultyQuality', 'Faculty quality'], ['studyMaterial', 'Study material'], ['doubtSupport', 'Doubt support'],
                  ['feeTransparency', 'Fee transparency'], ['batchManagement', 'Batch management'], ['valueForMoney', 'Value for money']
                ] as const).map(([key, label]) => (
                  <tr key={key}>
                    <th scope="row" className="py-3 px-4 text-left bg-[#f3f3ef]/40">{label}</th>
                    {comparedInstitutes.map(inst => {
                      const rating = inst.dimensionAverages?.[key];
                      return <td key={inst.id} className="py-3 px-4 border-l border-[#e3e3df]">
                        {rating == null ? 'Unavailable' : `${rating.toFixed(1)} / 5`}
                      </td>;
                    })}
                  </tr>
                ))}

                {/* 8. Facilities */}
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#2d4a2d] bg-[#f3f3ef]/40">Facilities & Highlights</td>
                  {comparedInstitutes.map((inst) => (
                    <td key={inst.id} className="py-3 px-4 border-l border-[#e3e3df]">
                      <div className="flex flex-wrap gap-1">
                        {inst.facilities.length === 0 && 'Not provided'}
                        {inst.facilities.map((fac, idx) => (
                          <span key={idx} className="bg-[#f3f3ef] border border-[#e3e3df] text-[10px] px-2 py-0.5 rounded text-[#2d4a2d]">
                            {fac}
                          </span>
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Profile Link */}
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#2d4a2d] bg-[#f3f3ef]/40">Action</td>
                  {comparedInstitutes.map((inst) => (
                    <td key={inst.id} className="py-3 px-4 border-l border-[#e3e3df]">
                      <Link
                        to={`/institutes/${inst.id}`}
                        className="px-3 py-1.5 bg-[#128C7E] hover:bg-[#075E54] text-white rounded-lg text-xs font-semibold inline-block transition-colors"
                      >
                        View Full Profile
                      </Link>
                    </td>
                  ))}
                </tr>

              </tbody>
            </table>

          </div>
        )}

      </div>
    </div>
  );
};
