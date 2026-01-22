
import React, { useState, useEffect, useCallback } from 'react';
import { CompetitorAnalysis, Competitor, SavedCompetitorSearch, SavedCompetitorAnalysis, SavedAnalysisSummary } from './types';
import { analyzeCompetitor, discoverCompetitors, generateAnalysisSummary } from './services/geminiService';
import ChatBot from './components/ChatBot';
import LiquidEther from './components/LiquidEther'; // Import the new component

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'summary' | 'analyze'>('analyze');
  const [competitorUrl, setCompetitorUrl] = useState('');
  const [analysis, setAnalysis] = useState<CompetitorAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisLoadingMessage, setAnalysisLoadingMessage] = useState<string | null>(null); // New state for analysis loading messages
  const [isApiKeySelected, setIsApiKeySelected] = useState(false);
  const [businessDescription, setBusinessDescription] = useState('');
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryLoadingMessage, setDiscoveryLoadingMessage] = useState<string | null>(null); // New state for discovery loading messages

  const [savedCompetitorSearches, setSavedCompetitorSearches] = useState<SavedCompetitorSearch[]>([]);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedCompetitorAnalysis[]>([]);
  const [savedSummaries, setSavedSummaries] = useState<SavedAnalysisSummary[]>([]);
  const [currentGeneratedSummary, setCurrentGeneratedSummary] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [summaryLoadingMessage, setSummaryLoadingMessage] = useState<string | null>(null); // Renamed from loadingStep


  // Load history from localStorage on mount
  useEffect(() => {
    checkApiKey();
    const loadedSearches = localStorage.getItem('campaignflow_competitor_searches');
    if (loadedSearches) {
      setSavedCompetitorSearches(JSON.parse(loadedSearches));
    }
    const loadedAnalyses = localStorage.getItem('campaignflow_competitor_analyses');
    if (loadedAnalyses) {
      const parsedAnalyses = JSON.parse(loadedAnalyses);
      setSavedAnalyses(parsedAnalyses);
      // Auto-load the most recent analysis if available
      if (parsedAnalyses.length > 0) {
        const mostRecentAnalysis = parsedAnalyses[0];
        setAnalysis(mostRecentAnalysis.analysis);
        setCompetitorUrl(mostRecentAnalysis.url);
        setActiveTab('analyze'); // Ensure the analyze tab is active to show the loaded data
      }
    }
    const loadedSummaries = localStorage.getItem('campaignflow_analysis_summaries');
    if (loadedSummaries) {
      setSavedSummaries(JSON.parse(loadedSummaries));
    }
  }, []);

  // Save history to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('campaignflow_competitor_searches', JSON.stringify(savedCompetitorSearches));
  }, [savedCompetitorSearches]);

  useEffect(() => {
    localStorage.setItem('campaignflow_competitor_analyses', JSON.stringify(savedAnalyses));
  }, [savedAnalyses]);

  useEffect(() => {
    localStorage.setItem('campaignflow_analysis_summaries', JSON.stringify(savedSummaries));
  }, [savedSummaries]);

  const checkApiKey = async () => {
    try {
      // @ts-ignore - window.aistudio is provided by the environment
      const selected = await window.aistudio.hasSelectedApiKey();
      setIsApiKeySelected(selected);
    } catch (err) {
      console.error("Error checking API key", err);
    }
  };

  const handleSelectApiKey = async () => {
    try {
      // @ts-ignore
      await window.aistudio.openSelectKey();
      setIsApiKeySelected(true);
    } catch (err) {
      console.error("Error selecting API key", err);
      return false; // Indicate failure
    }
    return true; // Indicate success
  };

  const handleDiscoverCompetitors = async () => {
    if (!businessDescription.trim() || isDiscovering) return;
    if (!isApiKeySelected && !(await handleSelectApiKey())) {
      return;
    }
    setIsDiscovering(true);
    setDiscoveryLoadingMessage('Searching the web for competitors...');
    setCompetitors([]);
    setAnalysis(null);
    setCurrentGeneratedSummary(null); // Clear summary when new discovery starts
    try {
      setDiscoveryLoadingMessage('Processing market data and trends...');
      const result = await discoverCompetitors(businessDescription);
      setDiscoveryLoadingMessage('Identifying top competitors and their websites...');
      setCompetitors(result);
      setSavedCompetitorSearches(prev => [
        { id: Date.now().toString(), timestamp: Date.now(), description: businessDescription, competitors: result },
        ...prev
      ]);
    } catch (err) {
      console.error(err);
      alert("Failed to discover competitors. Please try refining your business description.");
    } finally {
      setIsDiscovering(false);
      setDiscoveryLoadingMessage(null);
    }
  };

  const handleAnalyze = async () => {
    if (!competitorUrl.trim() || isAnalyzing) return;
    if (!isApiKeySelected && !(await handleSelectApiKey())) {
      return;
    }
    setIsAnalyzing(true);
    setAnalysisLoadingMessage('Accessing competitor website...');
    setAnalysis(null);
    setCurrentGeneratedSummary(null); // Clear summary when new analysis starts
    try {
      setAnalysisLoadingMessage('Extracting key marketing data...');
      const result = await analyzeCompetitor(competitorUrl);
      setAnalysisLoadingMessage('Formulating strategic insights...');
      setAnalysis(result);
      setSavedAnalyses(prev => [
        { id: Date.now().toString(), timestamp: Date.now(), url: competitorUrl, analysis: result },
        ...prev
      ]);
    } catch (err) {
      console.error(err);
      alert("Failed to analyze competitor. Please ensure the URL is accessible and try again.");
    } finally {
      setIsAnalyzing(false);
      setAnalysisLoadingMessage(null);
    }
  };

  const handleGenerateSummaryFromAnalysis = async (currentAnalysis: CompetitorAnalysis, analysisId: string, sourceUrl: string) => {
    if (isGeneratingSummary || !currentAnalysis) return;
    if (!isApiKeySelected && !(await handleSelectApiKey())) {
      return;
    }
    setIsGeneratingSummary(true);
    setSummaryLoadingMessage('Synthesizing strategic insights...');
    try {
      setSummaryLoadingMessage('Structuring key takeaways...');
      const summaryText = await generateAnalysisSummary(currentAnalysis);
      setSummaryLoadingMessage('Finalizing strategic summary...');
      setCurrentGeneratedSummary(summaryText);
      setSavedSummaries(prev => [
        { id: Date.now().toString(), timestamp: Date.now(), analysisId: analysisId, summaryText: summaryText, sourceUrl: sourceUrl },
        ...prev
      ]);
    } catch (error: any) {
      console.error(error);
      setCurrentGeneratedSummary('Failed to generate summary. Please try again.');
    } finally {
      setIsGeneratingSummary(false);
      setSummaryLoadingMessage(null);
    }
  };

  const loadSavedSearch = useCallback((search: SavedCompetitorSearch) => {
    setBusinessDescription(search.description);
    setCompetitors(search.competitors);
    setAnalysis(null); // Clear any active analysis when loading a search
    setCompetitorUrl(''); // Clear URL input as well
    setCurrentGeneratedSummary(null); // Clear summary
    setActiveTab('analyze'); // Ensure we're on the analyze tab
  }, []);

  const deleteSavedSearch = useCallback((id: string) => {
    setSavedCompetitorSearches(prev => prev.filter(s => s.id !== id));
  }, []);

  const loadSavedAnalysis = useCallback((item: SavedCompetitorAnalysis) => {
    setCompetitorUrl(item.url);
    setAnalysis(item.analysis);
    setBusinessDescription(''); // Clear discovery input
    setCompetitors([]); // Clear discovered competitors
    setCurrentGeneratedSummary(null); // Clear summary
    setActiveTab('analyze'); // Ensure we're on the analyze tab
  }, []);

  const deleteSavedAnalysis = useCallback((id: string) => {
    setSavedAnalyses(prev => prev.filter(a => a.id !== id));
    // Also delete any summaries linked to this analysis
    setSavedSummaries(prev => prev.filter(s => s.analysisId !== id));
  }, []);

  const loadSavedSummary = useCallback((summaryItem: SavedAnalysisSummary) => {
    setCurrentGeneratedSummary(summaryItem.summaryText);
    const relatedAnalysis = savedAnalyses.find(a => a.id === summaryItem.analysisId);
    if (relatedAnalysis) {
      setAnalysis(relatedAnalysis.analysis);
      setCompetitorUrl(relatedAnalysis.url);
    } else {
      setAnalysis(null);
      setCompetitorUrl('');
    }
    setBusinessDescription('');
    setCompetitors([]);
    setActiveTab('summary');
  }, [savedAnalyses]);

  const deleteSavedSummary = useCallback((id: string) => {
    setSavedSummaries(prev => prev.filter(s => s.id !== id));
  }, []);

  const clearAllHistory = useCallback(() => {
    if (window.confirm("Are you sure you want to clear all saved history? This includes competitor searches, analyses, and summaries.")) {
      setSavedCompetitorSearches([]);
      setSavedAnalyses([]);
      setSavedSummaries([]);
    }
  }, []);

  const currentAnalysisId = savedAnalyses.find(sa => sa.analysis === analysis)?.id || Date.now().toString();

  return (
    <>
      <div className="absolute inset-0 z-[-10]">
        <LiquidEther
          mouseForce={20}
          cursorSize={100}
          isViscous
          viscous={30}
          iterationsViscous={32}
          iterationsPoisson={32}
          dt={0.014}
          BFECC={true}
          resolution={0.5}
          isBounce={false}
          colors={["#5227FF","#FF9FFC","#B19EEF"]}
          autoDemo
          autoSpeed={0.5}
          autoIntensity={2.2}
          takeoverDuration={0.25}
          autoResumeDelay={3000}
          autoRampDuration={0.6}
        />
      </div>
      <div className="max-w-7xl mx-auto px-4 py-12 pb-32 relative z-10">
        <header className="mb-12 text-center relative z-10">
          <h1 className="text-5xl font-bold animated-gradient-text mb-4">
            UR Analysis
          </h1>
          <p className="text-white/60 text-lg mb-8">End-to-end marketing intelligence suite powered by Gemini 3</p>
          <div className="flex justify-center gap-4">
            <button 
              onClick={() => setActiveTab('summary')}
              className={`px-8 py-3 rounded-full font-semibold transition-all duration-300 ${activeTab === 'summary' ? 'bg-indigo-600 shadow-lg shadow-indigo-500/20' : 'bg-white/5 hover:bg-white/10 text-white/50'}`}
            >
              Summary
            </button>
            <button 
              onClick={() => setActiveTab('analyze')}
              className={`px-8 py-3 rounded-full font-semibold transition-all duration-300 ${activeTab === 'analyze' ? 'bg-indigo-600 shadow-lg shadow-indigo-500/20' : 'bg-white/5 hover:bg-white/10 text-white/50'}`}
            >
              Competitive Intel
            </button>
          </div>
        </header>

        <main className="grid lg:grid-cols-12 gap-10 relative z-10">
          <section className="lg:col-span-4 space-y-6">
            {activeTab === 'summary' ? (
              <div className="glass-card p-6 rounded-3xl shadow-2xl space-y-6">
                <div>
                  <h3 className="text-xl font-bold mb-2 text-white">Generate Strategic Summary</h3>
                  <p className="text-sm text-white/70 mb-4">
                    Leverage the power of AI to distil complex competitor analyses into actionable strategic insights.
                  </p>
                  {analysis && (
                    <button
                      onClick={() => handleGenerateSummaryFromAnalysis(analysis, currentAnalysisId, competitorUrl)}
                      disabled={isGeneratingSummary || !analysis}
                      className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-30 py-4 rounded-2xl font-bold text-lg shadow-xl shadow-indigo-600/10 transition-all transform active:scale-[0.98]"
                    >
                      {isGeneratingSummary ? 'Synthesizing...' : 'Generate Summary from Analysis'}
                    </button>
                  )}
                  {!analysis && (
                    <div className="bg-white/5 p-4 rounded-xl text-white/50 text-center">
                      No active competitor analysis. Please conduct an analysis first.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="bg-[#1a1d23] border border-white/10 p-6 rounded-3xl shadow-2xl space-y-8">
                  <div>
                    <h3 className="text-xl font-bold mb-2">Discover Competitors</h3>
                    <p className="text-sm text-white/50 mb-4">Describe your business to find your top competitors in the market.</p>
                    <textarea
                      value={businessDescription}
                      onChange={(e) => setBusinessDescription(e.target.value)}
                      placeholder="e.g., A project management tool for small teams"
                      className="w-full h-28 bg-[#0f1115] border border-white/10 rounded-2xl p-4 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none transition-all"
                    />
                    <button
                      onClick={handleDiscoverCompetitors}
                      disabled={isDiscovering || !businessDescription.trim()}
                      className="w-full mt-4 bg-white/10 hover:bg-white/20 py-3 rounded-xl font-bold transition-all disabled:opacity-30"
                    >
                      {isDiscovering ? 'Discovering...' : 'Find Competitors'}
                    </button>
                  </div>
                  <div className="border-t border-white/10"></div>
                  <div>
                    <h3 className="text-xl font-bold mb-2">Deep Dive Analysis</h3>
                    <p className="text-sm text-white/50 mb-4">Select a competitor or enter a URL to analyze their strategy.</p>
                    <input 
                      type="url"
                      value={competitorUrl}
                      onChange={(e) => setCompetitorUrl(e.target.value)}
                      placeholder="https://competitor.com/landing"
                      className="w-full bg-[#0f1115] border border-white/10 rounded-xl p-4 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    />
                    <button
                      onClick={handleAnalyze}
                      disabled={isAnalyzing || !competitorUrl.trim()}
                      className="w-full mt-4 bg-white/10 hover:bg-white/20 py-3 rounded-xl font-bold transition-all disabled:opacity-30"
                    >
                      {isAnalyzing ? 'Analyzing Strategy...' : 'Perform Scan'}
                    </button>
                  </div>
                </div>

                {(savedCompetitorSearches.length > 0 || savedAnalyses.length > 0 || savedSummaries.length > 0) && (
                  <div className="bg-[#1a1d23] border border-white/10 p-6 rounded-3xl shadow-2xl space-y-6 mt-6">
                    <h3 className="text-xl font-bold mb-4">History</h3>
                    {savedCompetitorSearches.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold uppercase tracking-wider text-white/40">Discovery Searches</h4>
                        {savedCompetitorSearches.map((item) => (
                          <div key={item.id} className="flex items-center justify-between bg-white/5 p-3 rounded-xl border border-white/5 hover:border-indigo-500/50 transition-all">
                            <span className="text-sm text-white/80 cursor-pointer" onClick={() => loadSavedSearch(item)}>
                              {item.description.substring(0, 50)}... ({new Date(item.timestamp).toLocaleDateString()})
                            </span>
                            <button onClick={() => deleteSavedSearch(item.id)} className="text-white/30 hover:text-red-400 ml-2">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {savedAnalyses.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold uppercase tracking-wider text-white/40 pt-4 border-t border-white/5 mt-4">Analyzed Pages</h4>
                        {savedAnalyses.map((item) => (
                          <div key={item.id} className="flex items-center justify-between bg-white/5 p-3 rounded-xl border border-white/5 hover:border-indigo-500/50 transition-all">
                            <span className="text-sm text-white/80 cursor-pointer" onClick={() => loadSavedAnalysis(item)}>
                              {item.url.substring(0, 50)}... ({new Date(item.timestamp).toLocaleDateString()})
                            </span>
                            <button onClick={() => deleteSavedAnalysis(item.id)} className="text-white/30 hover:text-red-400 ml-2">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {savedSummaries.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-sm font-bold uppercase tracking-wider text-white/40 pt-4 border-t border-white/5 mt-4">Generated Summaries</h4>
                        {savedSummaries.map((item) => (
                          <div key={item.id} className="flex items-center justify-between bg-white/5 p-3 rounded-xl border border-white/5 hover:border-indigo-500/50 transition-all">
                            <span className="text-sm text-white/80 cursor-pointer" onClick={() => loadSavedSummary(item)}>
                              Summary for {item.sourceUrl ? item.sourceUrl.substring(0, 30) + '...' : `Analysis ID ${item.analysisId.substring(0, 5)}...`} ({new Date(item.timestamp).toLocaleDateString()})
                            </span>
                            <button onClick={() => deleteSavedSummary(item.id)} className="text-white/30 hover:text-red-400 ml-2">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {(savedCompetitorSearches.length > 0 || savedAnalyses.length > 0 || savedSummaries.length > 0) && (
                      <button 
                        onClick={clearAllHistory}
                        className="w-full mt-6 bg-red-600/10 hover:bg-red-600/20 text-red-400 py-3 rounded-xl font-bold transition-all"
                      >
                        Clear All History
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

          <section className="lg:col-span-8">
            {/* Loading states for analyze and discover */}
            {isDiscovering && (
              <div className="h-[500px] border-2 border-dashed border-white/10 rounded-[2.5rem] flex flex-col items-center justify-center text-white/40">
                <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-6"></div>
                <p className="text-lg font-medium">{discoveryLoadingMessage}</p>
                <p className="text-sm">Please wait, this may take a moment.</p>
              </div>
            )}
            {isAnalyzing && (
              <div className="h-[500px] border-2 border-dashed border-white/10 rounded-[2.5rem] flex flex-col items-center justify-center text-white/40">
                <div className="w-12 h-12 border-4 border-purple-500/20 border-t-purple-500 rounded-full animate-spin mb-6"></div>
                <p className="text-lg font-medium">{analysisLoadingMessage}</p>
                <p className="text-sm">This involves accessing the web page and processing content.</p>
              </div>
            )}

            {/* Content for 'analyze' tab */}
            {activeTab === 'analyze' && !isDiscovering && !isAnalyzing && (
              analysis ? (
                <div className="space-y-6 animate-in">
                  {/* Analysis results */}
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="bg-indigo-500/10 border border-indigo-500/20 p-6 rounded-3xl">
                      <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-3">Value Proposition</h4>
                      <p className="text-white/90 leading-relaxed">{analysis.uvp}</p>
                    </div>
                    <div className="bg-purple-500/10 border border-purple-500/20 p-6 rounded-3xl">
                      <h4 className="text-xs font-bold text-purple-400 uppercase tracking-widest mb-3">Target Segment</h4>
                      <p className="text-white/90 leading-relaxed">{analysis.targetAudience}</p>
                    </div>
                  </div>
                  <div className="bg-[#1a1d23] border border-white/10 p-6 rounded-3xl">
                    <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-6">Marketing Tactics</h4>
                    <div className="grid md:grid-cols-2 gap-4">
                      {analysis.mainTactics.map((t, i) => (
                        <div key={i} className="flex items-start gap-3 bg-white/5 p-4 rounded-2xl">
                          <div className="w-2 h-2 mt-1.5 bg-green-500 rounded-full flex-shrink-0"></div>
                          <span className="text-white/80 text-sm">{t}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-pink-500/5 border border-pink-500/20 p-8 rounded-3xl relative overflow-hidden">
                    <h4 className="text-xs font-bold text-pink-400 uppercase tracking-widest mb-3">Winning Strategy</h4>
                    <p className="text-xl font-medium text-white mb-6 leading-relaxed">"{analysis.suggestedCounterAngle}"</p>
                    <button 
                      onClick={() => {
                        setActiveTab('summary');
                        handleGenerateSummaryFromAnalysis(analysis, currentAnalysisId, competitorUrl);
                      }} 
                      className="bg-pink-600 hover:bg-pink-500 text-white px-8 py-3 rounded-2xl font-bold transition-all flex items-center gap-3 shadow-lg shadow-pink-600/20"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                      Generate Summary
                    </button>
                  </div>
                  {analysis.sources && analysis.sources.length > 0 && (
                    <div className="bg-[#1a1d23] border border-white/10 p-6 rounded-3xl">
                      <h4 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-4">Grounding Sources</h4>
                      <div className="flex flex-wrap gap-2">
                        {analysis.sources.map((src, i) => (
                          <a key={i} href={src.uri} target="_blank" rel="noopener noreferrer" className="bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 px-4 py-2 rounded-xl text-xs font-medium text-indigo-300 transition-all flex items-center gap-2">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
                            {src.title}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : competitors.length > 0 ? (
                <div className="bg-[#1a1d23] border border-white/10 rounded-[2.5rem] p-8 animate-in">
                  <h3 className="text-xl font-bold mb-6">Discovered Competitors</h3>
                  <div className="space-y-4">
                    {competitors.map((c) => (
                      <div key={c.name} onClick={() => setCompetitorUrl(c.url)} className="bg-white/5 hover:bg-white/10 border border-transparent hover:border-indigo-500 p-4 rounded-2xl cursor-pointer transition-all">
                        <p className="font-bold text-white">{c.name}</p>
                        <p className="text-sm text-indigo-300">{c.url}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-[500px] border-2 border-dashed border-white/10 rounded-[2.5rem] flex flex-col items-center justify-center text-white/20">
                  <svg className="w-16 h-16 mb-6 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                  <p className="text-lg font-medium">No active analysis</p>
                  <p className="text-sm">Discover competitors or enter a URL to begin.</p>
                </div>
              )
            )}

            {/* Content for 'summary' tab */}
            {activeTab === 'summary' && (
              isGeneratingSummary ? (
                <div className="h-[500px] border-2 border-dashed border-white/10 rounded-[2.5rem] flex flex-col items-center justify-center text-white/40">
                  <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-6"></div>
                  <p className="text-lg font-medium">{summaryLoadingMessage}</p>
                  <p className="text-sm">Please wait, this may take a moment.</p>
                </div>
              ) : currentGeneratedSummary ? (
                <div className="bg-[#1a1d23] border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl animate-in">
                  <div className="p-6 bg-[#252a33] border-b border-white/10">
                    <h3 className="text-xs uppercase tracking-[0.2em] font-black text-white/40">Strategic Summary</h3>
                  </div>
                  <div className="p-10">
                    <p className="text-white/70 mb-6">Here is the strategic summary based on your analysis:</p>
                    <div className="prose prose-invert max-w-none">
                      <pre className="whitespace-pre-wrap font-sans text-white/80 leading-relaxed text-lg bg-transparent p-0 border-none">
                        {currentGeneratedSummary}
                      </pre>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-[500px] border-2 border-dashed border-white/10 rounded-[2.5rem] flex flex-col items-center justify-center text-white/20">
                  <svg className="w-16 h-16 mb-6 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                  <p className="text-lg font-medium">No summary generated</p>
                  <p className="text-sm">Generate a summary from an active competitor analysis.</p>
                </div>
              )
            )}
          </section>
        </main>

        <ChatBot />
      </div>
    </>
  );
};

export default App;