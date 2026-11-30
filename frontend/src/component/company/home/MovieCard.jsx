import { Link } from "react-router-dom";
import "./MovieCard.css";

const MovieCard = ({ movie }) => {
  const username = localStorage.getItem("username") || "";

  return (
    <Link
      to={`/company/${username}/media/${movie.media_id}`}
      className="link-product-card company-media-link"
    >
      <div className="movie-card-long">
        <div className="movie-card-long-2nd">
          <img className="movie-card-long-2nd-img" src={movie.poster} alt={movie.title} />
        </div>
        <div className="movie-card-long-3rd">
          <h3 className="movie-card-long-3rd-title">{movie.title}</h3>
          <p className="movie-card-long-3rd-rate">{movie.rating} <i className="fa fa-star" aria-hidden="true" /></p>
          <p className="movie-card-long-3rd-type">{movie.type}</p>
          <p className="movie-card-long-3rd-desc">{movie.description}</p>
          <span className="company-media-details">View details →</span>
        </div>
      </div>
    </Link>
  );
};

export default MovieCard;
