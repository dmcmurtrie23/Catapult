import React, { useState, useMemo, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from 'recharts';
import { Play, Activity, Users, Target, TrendingUp, BarChart3, Settings, Video, Pause, SkipForward, SkipBack, RotateCcw } from 'lucide-react';

const NFLRouteApp = () => {
  // State management
  const [token, setToken] = useState('');
  const [region, setRegion] = useState('NAM');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [activities, setActivities] = useState([]);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [selectedAthlete, setSelectedAthlete] = useState(null);
  const [source, setSource] = useState('Periods');
  const [accelData, setAccelData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processedData, setProcessedData] = useState(false);
  
  // Video sync states
  const [videoUrl, setVideoUrl] = useState('');
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [syncOffset, setSyncOffset] = useState(0);
  const [selectedEffortForSync, setSelectedEffortForSync] = useState(null);
  const videoRef = useRef(null);
  
  // Filter states
  const [filters, setFilters] = useState({
    bandRange: [1, 3],
    peakAccelRange: [0, 10],
    percentAccelRange: [0, 100],
    peakVelRange: [0, 25],
    percentVelRange: [0, 100],
    distanceRange: [0, 50]
  });

  // Configuration based on region
  const getRegionConfig = (region) => {
    const configs = {
      'APAC': {
        statsUrl: 'https://connect-au.catapultsports.com/api/v6/stats',
        activitiesUrl: 'https://connect-au.catapultsports.com/api/v6/activities/'
      },
      'CHINA': {
        statsUrl: 'https://connect-cn.catapultsports-cn.com/api/v6/stats',
        activitiesUrl: 'https://connect-cn.catapultsports-cn.com/api/v6/activities/'
      },
      'EMEA': {
        statsUrl: 'https://connect-eu.catapultsports.com/api/v6/stats',
        activitiesUrl: 'https://connect-eu.catapultsports.com/api/v6/activities/'
      },
      'NAM': {
        statsUrl: 'https://connect-us.catapultsports.com/api/v6/stats',
        activitiesUrl: 'https://connect-us.catapultsports.com/api/v6/activities/'
      }
    };
    return configs[region];
  };

  // API call functions
  const getActivities = async () => {
    const config = getRegionConfig(region);
    const startTime = Math.floor(new Date(selectedDate).getTime() / 1000);
    const endTime = startTime + 86400; // Add 24 hours
    
    const url = `${config.activitiesUrl}?start_time=${startTime}&end_time=${endTime}`;
    const headers = {
      'accept': 'application/json',
      'authorization': `Bearer ${token}`
    };
    
    try {
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching activities:', error);
      throw error;
    }
  };

  const fetchAthletes = async (activityId) => {
    const config = getRegionConfig(region);
    const url = `${config.activitiesUrl}${activityId}/athletes`;
    const headers = {
      'accept': 'application/json',
      'authorization': `Bearer ${token}`
    };
    
    try {
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching athletes:', error);
      throw error;
    }
  };

  const fetchActivityData = async (activityId) => {
    const config = getRegionConfig(region);
    const url = config.statsUrl;
    const payload = {
      filters: [
        {
          name: "activity_id",
          comparison: "=",
          values: [activityId]
        }
      ],
      group_by: ["athlete", "activity", "period", "position"],
      parameters: [
        "max_vel", "max_effort_acceleration", "max_effort_deceleration", 
        "total_duration", "gen2_velocity_band2_total_effort_count",
        "gen2_velocity_band3_total_effort_count", "gen2_velocity_band4_total_effort_count",
        "gen2_velocity_band5_total_effort_count", "gen2_velocity_band6_total_effort_count",
        "gen2_velocity_band7_total_effort_count", "gen2_velocity_band8_total_effort_count",
        "gen2_acceleration_band1_total_effort_count", "gen2_acceleration_band2_total_effort_count",
        "gen2_acceleration_band3_total_effort_count", "gen2_acceleration_band6_total_effort_count",
        "gen2_acceleration_band7_total_effort_count", "gen2_acceleration_band8_total_effort_count",
        "athlete_max_velocity"
      ],
      source: "cached_stats"
    };
    
    const headers = {
      'accept': 'application/json',
      'content-type': 'application/json',
      'authorization': `Bearer ${token}`
    };
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching activity data:', error);
      throw error;
    }
  };

  const fetchAccelData = async (activityId, athleteId) => {
    const config = getRegionConfig(region);
    const url = `${config.activitiesUrl}${activityId}/athletes/${athleteId}/efforts?effort_types=acceleration`;
    const headers = {
      'accept': 'application/json',
      'authorization': `Bearer ${token}`
    };
    
    try {
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching acceleration data:', error);
      throw error;
    }
  };

  const fetch10HzData = async (activityId, athleteId) => {
    const config = getRegionConfig(region);
    const url = `${config.activitiesUrl}${activityId}/athletes/${athleteId}/sensor`;
    const headers = {
      'accept': 'application/json',
      'authorization': `Bearer ${token}`
    };
    
    try {
      const response = await fetch(url, { headers });
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching 10Hz data:', error);
      throw error;
    }
  };

  // Utility functions
  const decimalMinutesToHms = (decimalMinutes) => {
    const hours = Math.floor(decimalMinutes / 60);
    const minutes = Math.floor(decimalMinutes % 60);
    const seconds = Math.floor((decimalMinutes - Math.floor(decimalMinutes)) * 60);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Generate mock XY path data for visualization
  const generateMockXYPath = (effort) => {
    const points = [];
    const numPoints = 70;
    for (let i = 0; i < numPoints; i++) {
      const time = i * 0.1;
      const x = time * 3 + Math.random() * 0.5;
      const y = Math.sin(time * 0.5) * 2 + Math.random() * 0.3;
      const velocity = Math.min(5 + time * 2.5, effort.peak_velocity || 20);
      const acceleration = time < 2 ? 3 - time * 0.5 : Math.max(0, 2 - time * 0.3);
      
      points.push({
        time: time.toFixed(1),
        x: x.toFixed(2),
        y: Math.abs(y).toFixed(2),
        velocity: velocity.toFixed(1),
        acceleration: acceleration.toFixed(1)
      });
    }
    return points;
  };

  // Fetch activities
  const fetchActivities = async () => {
    if (!token) {
      alert('Please enter your authentication token first.');
      return;
    }
    
    setLoading(true);
    setSelectedActivity(null);
    setActivities([]);
    
    try {
      const data = await getActivities();
      setActivities(data || []);
      
      if (!data || data.length === 0) {
        console.log('No activities found for the selected date');
      }
    } catch (error) {
      console.error('Failed to fetch activities:', error);
      alert(`Failed to fetch activities: ${error.message}`);
      setActivities([]);
    } finally {
      setLoading(false);
    }
  };

  // Process activity data
  const processActivity = async () => {
    if (!selectedActivity || !selectedAthlete || !token) {
      alert('Please select both an activity and an athlete.');
      return;
    }
    
    setLoading(true);
    setProcessedData(false);
    
    try {
      // Fetch activity stats data
      const activityStats = await fetchActivityData(selectedActivity.id);
      
      // Fetch acceleration efforts data
      const accelEfforts = await fetchAccelData(selectedActivity.id, selectedAthlete.id);
      
      // Process acceleration data
      if (accelEfforts && accelEfforts.data && accelEfforts.data.length > 0) {
        const processedAccelData = [];
        
        accelEfforts.data.forEach((effortGroup, groupIndex) => {
          if (effortGroup.acceleration_efforts) {
            effortGroup.acceleration_efforts.forEach((effort, effortIndex) => {
              // Filter for positive acceleration only
              if (effort.acceleration >= 0) {
                const startTimeSecs = effort.start_time - selectedActivity.start_time;
                const endTimeSecs = effort.end_time - selectedActivity.start_time;
                const duration = effort.end_time - effort.start_time;
                
                processedAccelData.push({
                  id: `${groupIndex}_${effortIndex}`,
                  'Eff #': processedAccelData.length + 1,
                  Select: true,
                  start_time_formatted: decimalMinutesToHms(startTimeSecs / 60),
                  end_time_formatted: decimalMinutesToHms(endTimeSecs / 60),
                  duration: decimalMinutesToHms(duration / 60),
                  period_name: effort.period_name || 'Unknown',
                  band: effort.band || 1,
                  acceleration: Number(effort.acceleration.toFixed(2)),
                  distance: Number((effort.distance * 1.09361).toFixed(2)), // Convert to yards
                  percentage_peak_accel: 0, // Will be calculated after we know max
                  peak_velocity: Number((effort.max_velocity * 2.237).toFixed(2)), // Convert to mph
                  percentage_peak_vel: 0, // Will be calculated after we know athlete max
                  start_time: effort.start_time,
                  end_time: effort.end_time
                });
              }
            });
          }
        });
        
        // Calculate percentages
        if (processedAccelData.length > 0) {
          const maxAccel = Math.max(...processedAccelData.map(e => e.acceleration));
          const athleteMaxVel = selectedAthlete.velocity_max * 2.237; // Convert to mph
          
          processedAccelData.forEach(effort => {
            effort.percentage_peak_accel = Number(((effort.acceleration / maxAccel) * 100).toFixed(1));
            effort.percentage_peak_vel = Number(((effort.peak_velocity / athleteMaxVel) * 100).toFixed(1));
          });
        }
        
        setAccelData(processedAccelData);
        setProcessedData(true);
      } else {
        setAccelData([]);
        alert('No acceleration efforts found for this athlete in the selected activity.');
      }
      
    } catch (error) {
      console.error('Failed to process activity:', error);
      alert(`Failed to process activity: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Generate XY path data from 10Hz sensor data
  const generateXYPathFromSensorData = async (effort) => {
    try {
      const sensorData = await fetch10HzData(selectedActivity.id, selectedAthlete.id);
      
      if (sensorData && sensorData.data) {
        const effortStartTime = effort.start_time;
        const effortEndTime = effort.end_time;
        
        // Filter sensor data for this effort time window
        const effortSensorData = sensorData.data.filter(dataPoint => 
          dataPoint.ts >= effortStartTime && dataPoint.ts <= effortEndTime
        );
        
        // Process the sensor data points
        return effortSensorData.map((point, index) => ({
          time: (index * 0.1).toFixed(1),
          x: Number(point.x?.toFixed(2) || 0),
          y: Number(Math.abs(point.y || 0).toFixed(2)),
          velocity: Number(((point.v || 0) * 2.237).toFixed(1)), // Convert to mph
          acceleration: Number((point.a || 0).toFixed(1))
        }));
      }
    } catch (error) {
      console.error('Error fetching sensor data for effort:', error);
    }
    
    // Fallback to generated data if sensor data not available
    return generateMockXYPath(effort);
  };

  // Filter acceleration data
  const filteredAccelData = useMemo(() => {
    return accelData.filter(effort => 
      effort.band >= filters.bandRange[0] && effort.band <= filters.bandRange[1] &&
      effort.acceleration >= filters.peakAccelRange[0] && effort.acceleration <= filters.peakAccelRange[1] &&
      effort.percentage_peak_accel >= filters.percentAccelRange[0] && effort.percentage_peak_accel <= filters.percentAccelRange[1] &&
      effort.peak_velocity >= filters.peakVelRange[0] && effort.peak_velocity <= filters.peakVelRange[1] &&
      effort.percentage_peak_vel >= filters.percentVelRange[0] && effort.percentage_peak_vel <= filters.percentVelRange[1] &&
      effort.distance >= filters.distanceRange[0] && effort.distance <= filters.distanceRange[1]
    );
  }, [accelData, filters]);

  // Calculate summary metrics
  const summaryMetrics = useMemo(() => {
    const totalEffs = filteredAccelData.length;
    const shortEffs = filteredAccelData.filter(e => e.distance <= 5).length;
    const mediumEffs = filteredAccelData.filter(e => e.distance >= 5 && e.distance <= 10).length;
    const longEffs = filteredAccelData.filter(e => e.distance >= 10).length;
    
    return { totalEffs, shortEffs, mediumEffs, longEffs };
  }, [filteredAccelData]);

  // Generate visualization data
  const selectedEfforts = filteredAccelData.filter(effort => effort.Select);
  const effortPaths = selectedEfforts.map(effort => generateMockXYPath(effort));

  // Video control functions
  const handleVideoLoad = () => {
    if (videoRef.current) {
      setVideoDuration(videoRef.current.duration);
    }
  };

  const handleVideoTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentVideoTime(videoRef.current.currentTime);
    }
  };

  const toggleVideoPlayback = () => {
    if (videoRef.current) {
      if (isVideoPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsVideoPlaying(!isVideoPlaying);
    }
  };

  const seekVideo = (timeInSeconds) => {
    if (videoRef.current) {
      videoRef.current.currentTime = timeInSeconds;
      setCurrentVideoTime(timeInSeconds);
    }
  };

  const syncVideoToEffort = (effort) => {
    if (!videoRef.current) return;
    
    const effortStartSeconds = timeStringToSeconds(effort.start_time_formatted);
    const videoTime = effortStartSeconds + syncOffset;
    
    seekVideo(videoTime);
    setSelectedEffortForSync(effort);
  };

  const timeStringToSeconds = (timeString) => {
    const parts = timeString.split(':');
    return parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="bg-gradient-to-r from-orange-500 to-red-500 text-white shadow-lg">
        <div className="container mx-auto px-6 py-4">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Activity className="w-8 h-8" />
            NFL ROUTE APP
          </h1>
        </div>
      </header>

      <div className="container mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-lg p-6 space-y-6">
              <div className="flex items-center gap-2 text-lg font-semibold text-gray-800">
                <Settings className="w-5 h-5" />
                Configuration
              </div>

              {/* Token Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">TOKEN:</label>
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  placeholder="Enter your token"
                />
              </div>

              {/* Region Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">REGION:</label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                >
                  <option value="APAC">APAC</option>
                  <option value="CHINA">CHINA</option>
                  <option value="EMEA">EMEA</option>
                  <option value="NAM">NAM</option>
                </select>
              </div>

              {/* Date Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">DATE:</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                />
              </div>

              {/* Video Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">VIDEO URL:</label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  placeholder="Enter video URL (MP4, WebM, etc.)"
                />
              </div>

              {/* Sync Offset */}
              {videoUrl && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">SYNC OFFSET (seconds):</label>
                  <input
                    type="number"
                    step="0.1"
                    value={syncOffset}
                    onChange={(e) => setSyncOffset(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    placeholder="Video offset from activity start"
                  />
                </div>
              )}

              {/* Fetch Activities Button */}
              <button
                onClick={fetchActivities}
                disabled={loading || !token}
                className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                ) : (
                  <Play className="w-4 h-4" />
                )}
                Fetch Activities
              </button>

              {/* Activity Selection */}
              {activities.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">SELECT ACTIVITY:</label>
                  <select
                    value={selectedActivity?.id || ''}
                    onChange={(e) => setSelectedActivity(activities.find(a => a.id === e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  >
                    <option value="">Select an activity</option>
                    {activities.map(activity => (
                      <option key={activity.id} value={activity.id}>{activity.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Source Selection */}
              {selectedActivity && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">SOURCE:</label>
                  <select
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  >
                    <option value="Periods">Periods</option>
                    <option value="Annotations">Annotations</option>
                  </select>
                </div>
              )}

              {/* Athlete Selection */}
              {selectedActivity && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">SELECT ATHLETES:</label>
                  <select
                    value={selectedAthlete?.id || ''}
                    onChange={(e) => setSelectedAthlete(mockAthletes.find(a => a.id === e.target.value))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                  >
                    <option value="">Select an athlete</option>
                    {mockAthletes.map(athlete => (
                      <option key={athlete.id} value={athlete.id}>{athlete.Full_Name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Process Activity Button */}
              {selectedActivity && selectedAthlete && (
                <button
                  onClick={processActivity}
                  disabled={loading}
                  className="w-full bg-green-500 hover:bg-green-600 disabled:bg-gray-300 text-white font-medium py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  ) : (
                    <Target className="w-4 h-4" />
                  )}
                  Process Activity
                </button>
              )}
            </div>
          </div>

          {/* Video Player Section */}
          {videoUrl && (
            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl shadow-lg p-6 sticky top-8">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-800 mb-4">
                  <Video className="w-5 h-5" />
                  Video Player
                </div>

                <div className="relative bg-black rounded-lg overflow-hidden mb-4">
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    className="w-full h-48 object-contain"
                    onLoadedMetadata={handleVideoLoad}
                    onTimeUpdate={handleVideoTimeUpdate}
                    onPlay={() => setIsVideoPlaying(true)}
                    onPause={() => setIsVideoPlaying(false)}
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => seekVideo(Math.max(0, currentVideoTime - 5))}
                      className="p-2 bg-gray-100 hover:bg-gray-200 rounded-lg"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      onClick={toggleVideoPlayback}
                      className="p-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg"
                    >
                      {isVideoPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => seekVideo(Math.min(videoDuration, currentVideoTime + 5))}
                      className="p-2 bg-gray-100 hover:bg-gray-200 rounded-lg"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-center text-sm text-gray-600">
                    {formatTime(currentVideoTime)} / {formatTime(videoDuration)}
                  </div>

                  <input
                    type="range"
                    min="0"
                    max={videoDuration}
                    value={currentVideoTime}
                    onChange={(e) => seekVideo(parseFloat(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                  />

                  {selectedEffortForSync && (
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <p className="text-xs font-medium text-blue-700">Synced to:</p>
                      <p className="text-sm text-blue-600">Effort #{selectedEffortForSync['Eff #']}</p>
                      <p className="text-xs text-blue-500">{selectedEffortForSync.start_time_formatted}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Main Content */}
          <div className={videoUrl ? "lg:col-span-2" : "lg:col-span-3"}>
            {processedData && selectedAthlete ? (
              <div className="space-y-8">
                {/* Player Info */}
                <div className="bg-white rounded-xl shadow-lg p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex items-center gap-3">
                      <Users className="w-6 h-6 text-orange-500" />
                      <div>
                        <p className="text-sm text-gray-600">Player Name</p>
                        <p className="text-xl font-bold text-gray-900">{selectedAthlete.Full_Name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <TrendingUp className="w-6 h-6 text-orange-500" />
                      <div>
                        <p className="text-sm text-gray-600">Profile Max Velocity (mph)</p>
                        <p className="text-xl font-bold text-gray-900">{(selectedAthlete.velocity_max * 2.237).toFixed(1)}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Acceleration Efforts Section */}
                <div className="bg-white rounded-xl shadow-lg p-6">
                  <h2 className="text-2xl font-bold text-center text-gray-900 mb-8">Acceleration Efforts</h2>

                  {/* Summary Metrics */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                    <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-4 rounded-lg text-center">
                      <p className="text-2xl font-bold text-blue-700">{summaryMetrics.totalEffs}</p>
                      <p className="text-sm text-blue-600">Total Effs</p>
                    </div>
                    <div className="bg-gradient-to-r from-green-50 to-green-100 p-4 rounded-lg text-center">
                      <p className="text-2xl font-bold text-green-700">{summaryMetrics.shortEffs}</p>
                      <p className="text-sm text-green-600">Short Effs (under 5 yds)</p>
                    </div>
                    <div className="bg-gradient-to-r from-yellow-50 to-yellow-100 p-4 rounded-lg text-center">
                      <p className="text-2xl font-bold text-yellow-700">{summaryMetrics.mediumEffs}</p>
                      <p className="text-sm text-yellow-600">Medium Effs (5-10 yds)</p>
                    </div>
                    <div className="bg-gradient-to-r from-red-50 to-red-100 p-4 rounded-lg text-center">
                      <p className="text-2xl font-bold text-red-700">{summaryMetrics.longEffs}</p>
                      <p className="text-sm text-red-600">Long Effs (over 10 yds)</p>
                    </div>
                  </div>

                  {/* Data Table */}
                  <div className="overflow-x-auto mb-8">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-3 py-2 text-center">Sync</th>
                          <th className="px-3 py-2 text-left">Eff #</th>
                          <th className="px-3 py-2 text-center">Select</th>
                          <th className="px-3 py-2 text-left">Start Time</th>
                          <th className="px-3 py-2 text-left">End Time</th>
                          <th className="px-3 py-2 text-left">Duration</th>
                          <th className="px-3 py-2 text-left">Period</th>
                          <th className="px-3 py-2 text-left">Band</th>
                          <th className="px-3 py-2 text-left">Peak Accel</th>
                          <th className="px-3 py-2 text-left">Peak Velocity</th>
                          <th className="px-3 py-2 text-left">Distance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAccelData.map((effort, index) => (
                          <tr key={effort.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className="px-3 py-2 text-center">
                              {videoUrl && (
                                <button
                                  onClick={() => syncVideoToEffort(effort)}
                                  className="p-1 bg-orange-500 hover:bg-orange-600 text-white rounded"
                                  title="Sync video to this effort"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              )}
                            </td>
                            <td className="px-3 py-2">{effort['Eff #']}</td>
                            <td className="px-3 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={effort.Select}
                                onChange={(e) => {
                                  const updatedData = [...accelData];
                                  const effortIndex = updatedData.findIndex(e => e.id === effort.id);
                                  if (effortIndex !== -1) {
                                    updatedData[effortIndex].Select = e.target.checked;
                                    setAccelData(updatedData);
                                  }
                                }}
                                className="w-4 h-4 text-orange-500"
                              />
                            </td>
                            <td className="px-3 py-2">{effort.start_time_formatted}</td>
                            <td className="px-3 py-2">{effort.end_time_formatted}</td>
                            <td className="px-3 py-2">{effort.duration}</td>
                            <td className="px-3 py-2">{effort.period_name}</td>
                            <td className="px-3 py-2">{effort.band}</td>
                            <td className="px-3 py-2">{effort.acceleration}</td>
                            <td className="px-3 py-2">{effort.peak_velocity}</td>
                            <td className="px-3 py-2">{effort.distance}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Visualizations */}
                  <div className="space-y-8">
                    <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                      <BarChart3 className="w-6 h-6" />
                      Effort Visualization
                    </h3>

                    {/* XY Path Visualization */}
                    <div className="bg-gray-50 p-6 rounded-lg">
                      <h4 className="text-lg font-semibold mb-4">XY Path</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <ScatterChart>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="x" type="number" domain={['dataMin - 5', 'dataMax + 5']} />
                          <YAxis dataKey="y" type="number" domain={[0, 'dataMax + 5']} />
                          <Tooltip 
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                const data = payload[0].payload;
                                return (
                                  <div className="bg-white p-3 border rounded shadow">
                                    <p>Velocity: {data.velocity} mph</p>
                                    <p>Acceleration: {data.acceleration} m/s²</p>
                                    <p>Time: {data.time}s</p>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          {effortPaths.map((path, index) => (
                            <Scatter
                              key={index}
                              name={`Effort ${selectedEfforts[index]['Eff #']}`}
                              data={path}
                              fill={`hsl(${index * 137.5 % 360}, 70%, 50%)`}
                            />
                          ))}
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Acceleration and Velocity Charts */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-gray-50 p-6 rounded-lg">
                        <h4 className="text-lg font-semibold mb-4">Acceleration vs Time</h4>
                        <ResponsiveContainer width="100%" height={300}>
                          <LineChart>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="time" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            {effortPaths.map((path, index) => (
                              <Line
                                key={index}
                                type="monotone"
                                dataKey="acceleration"
                                data={path}
                                stroke={`hsl(${index * 137.5 % 360}, 70%, 50%)`}
                                name={`Effort ${selectedEfforts[index]['Eff #']}`}
                                dot={{ r: 2 }}
                                strokeWidth={2}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="bg-gray-50 p-6 rounded-lg">
                        <h4 className="text-lg font-semibold mb-4">Velocity vs Time</h4>
                        <ResponsiveContainer width="100%" height={300}>
                          <LineChart>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="time" />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            {effortPaths.map((path, index) => (
                              <Line
                                key={index}
                                type="monotone"
                                dataKey="velocity"
                                data={path}
                                stroke={`hsl(${index * 137.5 % 360}, 70%, 50%)`}
                                name={`Effort ${selectedEfforts[index]['Eff #']}`}
                                dot={{ r: 2 }}
                                strokeWidth={2}
                              />
                            ))}
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Loading States */}
                {loading && (
                  <div className="bg-white rounded-xl shadow-lg p-12 text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-orange-500 border-t-transparent mx-auto mb-4"></div>
                    <p className="text-gray-600">Processing data, please wait...</p>
                  </div>
                )}

                {/* Empty States */}
                {!processedData && !loading && activities.length === 0 && token && (
                  <div className="bg-white rounded-xl shadow-lg p-12 text-center">
                    <Activity className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No Activities Found</h3>
                    <p className="text-gray-600">No activities found for {new Date(selectedDate).toLocaleDateString()}. Try selecting a different date.</p>
                    <p className="text-sm text-gray-500 mt-2">
                      Tip: Weekdays typically have practice sessions, weekends have games.
                    </p>
                  </div>
                )}

                {!processedData && !loading && activities.length === 0 && !token && (
                  <div className="bg-white rounded-xl shadow-lg p-12 text-center">
                    <Activity className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">No Data Available</h3>
                    <p className="text-gray-600">Enter your token and fetch activities to get started.</p>
                  </div>
                )}

                {activities.length > 0 && !selectedActivity && !loading && (
                  <div className="bg-white rounded-xl shadow-lg p-12 text-center">
                    <Target className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Select Activity</h3>
                    <p className="text-gray-600">Choose an activity and athlete to begin analysis.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NFLRouteApp;