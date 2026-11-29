import { useState, useEffect } from 'react';
import { useRedEye } from '../../context/RedEyeContext';

const stateClasses = ["eye__apple__center", "eye__apple__right", "eye__apple__left", "eye__apple__center", "eye__apple__focus", "eye__apple__center"];

export const RedEye = () => {
    const { isActive, toggle } = useRedEye();
    const [state, setEyeState] = useState(0);


    useEffect(() => {
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let interval;
        const syncMotion = () => {
            clearInterval(interval);
            if (motion.matches) {
                setEyeState(0);
                return;
            }
            interval = setInterval(() => {
                if (window.location.pathname !== '/packets') {
                    setEyeState(state => (state + 1) % stateClasses.length);
                } else if (!isActive) {
                    setEyeState(state => (state + 1) % 4);
                }
            }, 1500);
        };
        syncMotion();
        motion.addEventListener('change', syncMotion);
        return () => {
            motion.removeEventListener('change', syncMotion);
            clearInterval(interval);
        };
    }, [isActive]);

    const handleClick = () => {
        if(window.location.pathname === '/packets')
        {
            toggle();
            setEyeState(isActive ? 0 : 4);
        }
    }
    const stateClass = isActive ? 'eye__apple__focus' : stateClasses[state];
    return (
        <div className="eye" id="RedEye" onClick={handleClick}>
            <div className={`eye__apple ${stateClass}`} >
                <div className={`eye__apple__apple`} />
            </div>
            <span className="bloodrop" aria-hidden />
        </div>
    );
};
