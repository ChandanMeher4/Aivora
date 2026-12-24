import { Component } from 'react';
import FallbackFace from './FallbackFace.jsx';

export default class AvatarErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onCrash?.();
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6">
          <FallbackFace vad={this.props.vad} emotion={this.props.emotion} size={180} />
          <p className="text-xs text-gray-400">3D WebGL view unavailable — switched to 2D avatar.</p>
        </div>
      );
    }
    return this.props.children;
  }
}
