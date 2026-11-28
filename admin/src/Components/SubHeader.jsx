import React from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon';
import './AppLayout.css';

// Andar ke pages (detail, form) ka header: peeche jaane ka button + title
function SubHeader({ title, to, right }) {
  const navigate = useNavigate();

  return (
    <div className="sub-header">
      <button type="button" className="sub-back" onClick={() => navigate(to)} aria-label="Back">
        <Icon name="back" size={22} />
      </button>
      <h1>{title}</h1>
      {right || <span className="sub-spacer" />}
    </div>
  );
}

export default SubHeader;
