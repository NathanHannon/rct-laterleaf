import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCloud, faBookOpen, faWifi } from '@fortawesome/free-solid-svg-icons';
import type { Article } from '../../../interfaces/article';
import { getAllOfflineArticles } from '../../../services/offlineStorageService';
import './OfflineLibrary.scss';

export default function OfflineLibrary() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getAllOfflineArticles()
      .then((items) => {
        if (active) setArticles(items);
      })
      .catch(() => {
        if (active) setArticles([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="offline-library">
      <div className="offline-library__banner" role="status">
        <FontAwesomeIcon icon={faWifi} />
        <span>You&apos;re offline — showing articles saved for offline reading.</span>
      </div>

      <header className="offline-library__header">
        <h1>Offline Library</h1>
        <p>
          {articles.length === 1
            ? '1 article available offline'
            : `${articles.length} articles available offline`}
        </p>
      </header>

      {loading ? (
        <p className="offline-library__status">Loading saved articles...</p>
      ) : articles.length === 0 ? (
        <div className="offline-library__empty">
          <FontAwesomeIcon icon={faCloud} className="offline-library__empty-icon" />
          <h2>No articles saved for offline reading yet</h2>
          <p>
            When you&apos;re back online, open any article and choose{' '}
            <strong>Save for offline</strong> from the menu to read it anywhere without a connection.
          </p>
        </div>
      ) : (
        <div className="offline-library__list">
          {articles.map((article) => (
            <Link
              key={article.id}
              to={`/article/${article.id}`}
              className="offline-library__card"
            >
              <div className="offline-library__card-meta">
                <span>{article.siteName || article.author || 'Saved article'}</span>
                <span className="offline-library__badge">
                  <FontAwesomeIcon icon={faBookOpen} /> Available offline
                </span>
              </div>
              <h2 className="offline-library__card-title">{article.title}</h2>
              {article.excerpt && (
                <p className="offline-library__card-excerpt">{article.excerpt}</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
