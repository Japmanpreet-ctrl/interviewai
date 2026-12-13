import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { ServerUrl } from '../utils/config';
import Step3Report from '../components/Step3Report';
function InterviewReport() {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const result = await axios.get(ServerUrl + '/api/interview/report/' + id, {
          withCredentials: true,
        });
        setReport(result.data);
      } catch (error) {
        setErrorMessage(
          error?.response?.data?.message || 'Could not load this report. Please retry.',
        );
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 text-lg">Loading report…</p>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <p role="alert" className="mb-4 text-rose-700">
          {errorMessage}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return <Step3Report report={report} />;
}

export default InterviewReport;
