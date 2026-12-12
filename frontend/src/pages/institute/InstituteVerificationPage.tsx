import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage } from '../../services/api';
import { VerificationStepper } from '../../components/institute/VerificationStepper';
import { Institute, VerificationDocument } from '../../types';

export const InstituteVerificationPage: React.FC = () => {
  const { user } = useAuth();
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [doc, setDoc] = useState<VerificationDocument | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = useCallback(async () => {
    if (!user?.instituteId) return;
    setLoading(true);
    setLoadError('');
    try {
      const [profile, verification] = await Promise.all([api.getOwnInstitute(), api.getVerificationDoc()]);
      setInstitute(profile);
      setDoc(verification);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [user?.instituteId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) return <p className="p-8 text-center" role="status">Loading verification status…</p>;
  if (!institute || loadError) return <p className="p-8 text-center text-rose-700" role="alert">{loadError}</p>;

  return (
    <div className="min-h-screen bg-[#fafaf7] text-[#0f1a0f] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="border-b border-[#e3e3df] pb-4">
          <h1 className="text-2xl font-extrabold text-[#0f1a0f]">Institute Verification Center</h1>
          <p className="text-xs text-[#737373] mt-1">
            Upload representative authorization & business documentation to claim your verified badge.
          </p>
        </div>

        <VerificationStepper
          profile={institute}
          existingDoc={doc}
          onSubmitted={() => loadData()}
        />
      </div>
    </div>
  );
};
