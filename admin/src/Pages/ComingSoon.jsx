import React from 'react';
import Icon from '../Components/Icon';
import './Pages.css';

function ComingSoon({ title, icon = 'box' }) {
  return (
    <div className="coming-soon">
      <div className="stat-ico tone-purple">
        <Icon name={icon} size={26} />
      </div>
      <h3>{title}</h3>
      <p>This section will be added in the next step.</p>
    </div>
  );
}

export default ComingSoon;
