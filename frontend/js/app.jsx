// Main Application Router & Entry Point
function App() {
  const [currentUser, setCurrentUser] = React.useState(API.user);
  const [currentPage, setCurrentPage] = React.useState(() => {
    const hash = window.location.hash;
    if (hash === '#/resident' && API.user?.role === 'resident') return 'resident-portal';
    if (hash === '#/manager' && API.user?.role === 'manager') return 'manager-portal';
    return 'home';
  });

  // Modal controls
  const [residentModalOpen, setResidentModalOpen] = React.useState(false);
  const [residentModalMode, setResidentModalMode] = React.useState('login');
  const [managerModalOpen, setManagerModalOpen] = React.useState(false);
  const [preselectedCategory, setPreselectedCategory] = React.useState(null);

  // Sync hash routing
  React.useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash === '#/resident') {
        if (currentUser?.role === 'resident') {
          setCurrentPage('resident-portal');
        } else {
          setResidentModalMode('login');
          setResidentModalOpen(true);
        }
      } else if (hash === '#/manager') {
        if (currentUser?.role === 'manager') {
          setCurrentPage('manager-portal');
        } else {
          setManagerModalOpen(true);
        }
      } else {
        setCurrentPage('home');
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [currentUser]);

  const navigateTo = (page) => {
    setCurrentPage(page);
    if (page === 'resident-portal') window.location.hash = '#/resident';
    else if (page === 'manager-portal') window.location.hash = '#/manager';
    else window.location.hash = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenResidentLogin = (mode = 'login') => {
    setResidentModalMode(mode);
    setResidentModalOpen(true);
  };

  const handleOpenManagerLogin = () => {
    setManagerModalOpen(true);
  };

  const handleResidentAuthSuccess = (user) => {
    setCurrentUser(user);
    navigateTo('resident-portal');
  };

  const handleManagerAuthSuccess = (user) => {
    setCurrentUser(user);
    navigateTo('manager-portal');
  };

  const handleLogout = () => {
    API.auth.logout();
    setCurrentUser(null);
    navigateTo('home');
  };

  const handleOpenComplaintFromService = (categoryName) => {
    setPreselectedCategory(categoryName);
    if (currentUser) {
      navigateTo(currentUser.role === 'manager' ? 'manager-portal' : 'resident-portal');
    } else {
      setResidentModalMode('login');
      setResidentModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between selection:bg-[#D4AF37] selection:text-[#2C1810]">
      
      {/* 1. PUBLIC HOMEPAGE */}
      {currentPage === 'home' && (
        <>
          <window.Navbar
            user={currentUser}
            onOpenResidentLogin={handleOpenResidentLogin}
            onOpenManagerLogin={handleOpenManagerLogin}
            onNavigate={navigateTo}
            currentPage={currentPage}
          />

          <main className="flex-grow">
            <window.Hero
              user={currentUser}
              onOpenResidentLogin={handleOpenResidentLogin}
              onNavigate={navigateTo}
            />

            <window.AboutSection />

            <window.ServicesSection
              onOpenComplaintModal={handleOpenComplaintFromService}
            />

            <window.StatsSection />

            <window.ResolutionProcess />

            <window.EmergencyDirectory />

            <window.FAQSection />
          </main>

          <window.Footer
            onOpenResidentLogin={handleOpenResidentLogin}
            onOpenManagerLogin={handleOpenManagerLogin}
            onNavigate={navigateTo}
          />
        </>
      )}

      {/* 2. RESIDENT DASHBOARD */}
      {currentPage === 'resident-portal' && (
        <window.ResidentDashboard
          user={currentUser || { name: 'Resident', block: 'Block A', flat_number: 'A-101' }}
          onLogout={handleLogout}
          onBackToHome={() => navigateTo('home')}
          preselectedCategory={preselectedCategory}
        />
      )}

      {/* 3. MANAGER DASHBOARD */}
      {currentPage === 'manager-portal' && (
        <window.ManagerPortal
          user={currentUser || { name: 'Estate Manager', role: 'manager' }}
          onLogout={handleLogout}
          onBackToHome={() => navigateTo('home')}
        />
      )}

      {/* AUTH MODALS */}
      <window.ResidentAuthModals
        isOpen={residentModalOpen}
        initialMode={residentModalMode}
        onClose={() => setResidentModalOpen(false)}
        onSuccess={handleResidentAuthSuccess}
      />

      <window.ManagerLoginModal
        isOpen={managerModalOpen}
        onClose={() => setManagerModalOpen(false)}
        onSuccess={handleManagerAuthSuccess}
      />

    </div>
  );
}

// Render to Root
const rootElement = document.getElementById('root');
const root = ReactDOM.createRoot(rootElement);
root.render(<App />);

